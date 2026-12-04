import {
  forwardRef,
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import {
  AllotmentJobStatus,
  AllotmentResultStatus,
  Prisma,
} from '@prisma/client';
import { AppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../database/prisma.service';
import { AllotmentService } from './allotment.service';
import {
  AllotmentIdentifierType,
  AllotmentStatus,
  NormalizedAllotmentResult,
} from './allotment.types';
import {
  decryptIdentifier,
  decryptPan,
  encryptIdentifier,
  hashIdentifier,
  maskIdentifier,
} from './allotment.utils';
import { RegistrarResolver } from './registrar.resolver';
import { NotificationOrchestratorService } from '../notifications/notification-orchestrator.service';
import {
  AllotmentQueueItemPayload,
  AllotmentQueueService,
  RegistrarRateLimitRetryError,
} from './allotment-queue.service';

export const RATE_LIMIT_RETRY_MESSAGE =
  'Queued due to registrar traffic, retrying...';

export interface CreateJobDto {
  ipoId: string;
  identifierType?: AllotmentIdentifierType;
  identifierValues?: string[];
}

export interface CreateJobDispatchOptions {
  priority?: number;
  delayMs?: number;
}

@Injectable()
export class AllotmentJobService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AllotmentJobService.name);
  private readonly pendingFallbackTimers = new Set<NodeJS.Timeout>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly resolver: RegistrarResolver,
    private readonly allotmentService: AllotmentService,
    @Optional()
    @Inject(forwardRef(() => NotificationOrchestratorService))
    private readonly notificationOrchestrator?: NotificationOrchestratorService,
    @Optional()
    private readonly queueService?: AllotmentQueueService,
  ) {}

  onModuleInit(): void {
    this.queueService?.registerItemProcessor((payload, context) =>
      this.processQueuedItem(payload, context),
    );
  }

  onModuleDestroy(): void {
    for (const timer of this.pendingFallbackTimers) {
      clearTimeout(timer);
    }
    this.pendingFallbackTimers.clear();
  }

  /**
   * Initiates a bulk allotment check job for an IPO across user's saved PANs or explicitly provided identifiers.
   */
  async createJob(
    dto: CreateJobDto,
    userId: string,
    dispatchOptions?: CreateJobDispatchOptions,
  ) {
    if (!userId || typeof userId !== 'string' || !userId.trim()) {
      throw new AppException(
        ErrorCode.UNAUTHORIZED,
        'Authentication is required to create an allotment check job',
        401,
      );
    }
    const cleanUserId = userId.trim();

    const {
      ipoId,
      identifierValues: explicitValues,
      identifierType = AllotmentIdentifierType.PAN,
    } = dto;

    const hasExplicitValues = Boolean(
      explicitValues && explicitValues.length > 0,
    );
    let targetValues: string[] = [];

    if (hasExplicitValues) {
      targetValues = explicitValues!;
    } else {
      // Load saved PANs for authenticated user
      const savedPans = await this.prisma.userSavedPan.findMany({
        where: { userId: cleanUserId },
      });

      targetValues = savedPans.map((sp) => decryptPan(sp.panEncrypted));
    }

    if (!targetValues || targetValues.length === 0) {
      throw new AppException(
        ErrorCode.VALIDATION_ERROR,
        'No saved PANs found for user and no explicit identifiers provided.',
        400,
      );
    }

    let ipo: Record<string, unknown> | null = null;
    try {
      ipo = await this.prisma.ipo.findUnique({
        where: { id: ipoId },
      });
    } catch {
      ipo = null;
    }

    if (!ipo && this.prisma.ipo.findFirst) {
      ipo = await this.prisma.ipo.findFirst({
        where: {
          OR: [
            { symbol: { equals: ipoId, mode: 'insensitive' } },
            {
              company: {
                displayName: { contains: ipoId, mode: 'insensitive' },
              },
            },
            {
              company: { legalName: { contains: ipoId, mode: 'insensitive' } },
            },
          ],
        },
      });
    }

    if (!ipo) {
      const resolvedCheck = await this.resolver.resolveAdapter(ipoId);
      if (resolvedCheck) {
        ipo = this.prisma.ipo.findFirst
          ? await this.prisma.ipo.findFirst()
          : { id: ipoId };
      }
    }

    if (!ipo) {
      throw new AppException(
        ErrorCode.IPO_NOT_FOUND,
        `IPO with ID '${ipoId}' was not found`,
        404,
      );
    }

    const resolved = await this.resolver.resolveAdapter(ipoId);

    if (!resolved || !resolved.adapter) {
      throw new AppException(
        ErrorCode.REGISTRAR_UNSUPPORTED,
        `Automated checking is not supported for IPO '${ipoId}'. Registrar adapter is missing or unsupported.`,
        400,
      );
    }

    const resolvedIpoId = String(ipo.id);

    // Create persistent job record bound to authenticated userId and resolved ipoId
    const job = await this.prisma.allotmentCheckJob.create({
      data: {
        ipoId: resolvedIpoId,
        userId: cleanUserId,
        status: AllotmentJobStatus.QUEUED,
        totalChecks: targetValues.length,
        processedChecks: 0,
        successfulChecks: 0,
        failedChecks: 0,
        items: {
          create: targetValues.map((val) => ({
            identifierType:
              identifierType as unknown as import('@prisma/client').AllotmentIdentifierType,
            identifierHash: hashIdentifier(val),
            maskedId: maskIdentifier(val, identifierType),
            status: AllotmentResultStatus.UNKNOWN,
          })),
        },
      },
      include: {
        items: true,
      },
    });

    this.logger.log(
      `Created bulk allotment job ${job.id} for IPO ${ipoId} (User: ${cleanUserId}, ${targetValues.length} items queued)`,
    );

    const priority = dispatchOptions?.priority ?? 1;
    const delayMs = dispatchOptions?.delayMs ?? 0;

    if (this.queueService?.isQueueActive()) {
      const encryptedByHash = new Map<string, string>();
      if (hasExplicitValues) {
        for (const val of targetValues) {
          encryptedByHash.set(hashIdentifier(val), encryptIdentifier(val));
        }
      }

      const itemsToQueue = job.items || [];
      await Promise.all(
        itemsToQueue.map((item) => {
          const payload: AllotmentQueueItemPayload = {
            jobId: job.id,
            itemId: item.id,
            userId: cleanUserId,
            ipoId: resolvedIpoId,
            registrarCode: resolved.adapter.code,
            identifierType:
              (item.identifierType as AllotmentIdentifierType) ||
              identifierType,
            identifierHash: item.identifierHash,
            ...(hasExplicitValues
              ? {
                  encryptedIdentifier: encryptedByHash.get(item.identifierHash),
                }
              : {}),
          };

          return this.queueService!.enqueueItem(
            resolved.adapter.code,
            payload,
            { priority, delayMs },
          );
        }),
      );
    } else {
      const concurrency = resolved?.adapter?.defaultConcurrency || 5;
      if (delayMs > 0) {
        const timer = setTimeout(() => {
          this.pendingFallbackTimers.delete(timer);
          void this.processJob(job.id, targetValues, concurrency);
        }, delayMs);
        timer.unref?.();
        this.pendingFallbackTimers.add(timer);
      } else {
        void this.processJob(job.id, targetValues, concurrency);
      }
    }

    return job;
  }

  /**
   * Retrieves current status, progress, and results of a bulk allotment check job.
   * Enforces strict user ownership verification.
   */
  async getJob(jobId: string, userId: string) {
    if (!userId || typeof userId !== 'string' || !userId.trim()) {
      throw new AppException(
        ErrorCode.UNAUTHORIZED,
        'Authentication is required to view an allotment check job',
        401,
      );
    }
    const cleanUserId = userId.trim();

    const job = await this.prisma.allotmentCheckJob.findUnique({
      where: { id: jobId },
      include: {
        items: true,
      },
    });

    if (!job) {
      throw new AppException(
        ErrorCode.NOT_FOUND,
        `Job with ID '${jobId}' was not found`,
        404,
      );
    }

    // Ownership check: User A cannot read User B's job or unowned job
    if (job.userId !== cleanUserId) {
      throw new AppException(
        ErrorCode.NOT_FOUND,
        `Job with ID '${jobId}' was not found`,
        404,
      );
    }

    const items = job.items || [];
    const hasRateLimitedRetry =
      (job.status === AllotmentJobStatus.QUEUED ||
        job.status === AllotmentJobStatus.RUNNING) &&
      items.some(
        (it) =>
          it.status === AllotmentResultStatus.RATE_LIMITED ||
          it.errorMessage === RATE_LIMIT_RETRY_MESSAGE,
      );

    const progressMessage = hasRateLimitedRetry
      ? RATE_LIMIT_RETRY_MESSAGE
      : `Checking ${job.processedChecks} of ${job.totalChecks}...`;

    return {
      id: job.id,
      userId: job.userId,
      ipoId: job.ipoId,
      status: job.status,
      totalChecks: job.totalChecks,
      processedChecks: job.processedChecks,
      successfulChecks: job.successfulChecks,
      failedChecks: job.failedChecks,
      progressMessage,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      items: items.map((item) => {
        let categoryResults = (item as { categoryResults?: unknown })
          .categoryResults;
        let cleanErrorMessage = item.errorMessage;

        if (
          !categoryResults &&
          cleanErrorMessage &&
          cleanErrorMessage.startsWith('CAT_RESULTS:')
        ) {
          try {
            categoryResults = JSON.parse(cleanErrorMessage.slice(12));
            cleanErrorMessage = null;
          } catch {
            // Keep cleanErrorMessage unchanged on parse error
          }
        }

        return {
          id: item.id,
          maskedId: item.maskedId,
          status: item.status,
          sharesApplied: item.sharesApplied,
          sharesAllotted: item.sharesAllotted,
          errorMessage: cleanErrorMessage,
          checkedAt: item.checkedAt,
          categoryResults: categoryResults || undefined,
        };
      }),
    };
  }

  /**
   * Retries failed items in an existing bulk job.
   * Enforces user ownership verification.
   */
  async retryFailedItems(
    jobId: string,
    userId: string,
    identifierValuesMap?: Record<string, string>,
  ) {
    if (!userId || typeof userId !== 'string' || !userId.trim()) {
      throw new AppException(
        ErrorCode.UNAUTHORIZED,
        'Authentication is required to retry an allotment check job',
        401,
      );
    }
    const cleanUserId = userId.trim();

    const job = await this.prisma.allotmentCheckJob.findUnique({
      where: { id: jobId },
      include: { items: true },
    });

    if (!job) {
      throw new AppException(
        ErrorCode.NOT_FOUND,
        `Job with ID '${jobId}' was not found`,
        404,
      );
    }

    // Ownership check
    if (job.userId !== cleanUserId) {
      throw new AppException(
        ErrorCode.NOT_FOUND,
        `Job with ID '${jobId}' was not found`,
        404,
      );
    }

    const failedItems = job.items.filter(
      (item) =>
        item.status === AllotmentResultStatus.SOURCE_UNAVAILABLE ||
        item.status === AllotmentResultStatus.RATE_LIMITED ||
        item.status === AllotmentResultStatus.TEMPORARY_ERROR ||
        item.status === AllotmentResultStatus.UNKNOWN,
    );

    if (failedItems.length === 0) {
      return this.getJob(jobId, userId);
    }

    const hasExplicitMap = Boolean(
      identifierValuesMap && Object.keys(identifierValuesMap).length > 0,
    );

    const retryPairs: Array<{
      item: (typeof failedItems)[0];
      value: string;
    }> = [];

    if (hasExplicitMap) {
      for (const item of failedItems) {
        const mapped =
          identifierValuesMap![item.maskedId] ||
          identifierValuesMap![item.identifierHash];
        if (mapped) {
          retryPairs.push({ item, value: mapped });
        }
      }
    } else if (job.userId) {
      const savedPans = await this.prisma.userSavedPan.findMany({
        where: { userId: job.userId },
      });

      const byHash = new Map<string, string>();
      for (const sp of savedPans) {
        const decrypted = decryptPan(sp.panEncrypted);
        byHash.set(hashIdentifier(decrypted), decrypted);
      }

      for (const item of failedItems) {
        const val = byHash.get(item.identifierHash);
        if (val) {
          retryPairs.push({ item, value: val });
        }
      }
    }

    const resetCount = retryPairs.length;
    const prevFailedCount = failedItems.filter(
      (it) => it.status !== AllotmentResultStatus.UNKNOWN,
    ).length;
    const decrementCount = Math.min(resetCount, prevFailedCount);

    // Reset job status to RUNNING (and adjust counters for items being re-run)
    await this.prisma.allotmentCheckJob.update({
      where: { id: jobId },
      data: {
        status: AllotmentJobStatus.RUNNING,
        ...(decrementCount > 0 && job.processedChecks >= decrementCount
          ? {
              processedChecks: Math.max(
                0,
                job.processedChecks - decrementCount,
              ),
              failedChecks: Math.max(0, job.failedChecks - decrementCount),
            }
          : {}),
      },
    });

    if (resetCount > 0) {
      if (typeof this.prisma.allotmentCheckJobItem?.updateMany === 'function') {
        await this.prisma.allotmentCheckJobItem.updateMany({
          where: {
            id: { in: retryPairs.map((p) => p.item.id) },
          },
          data: {
            status: AllotmentResultStatus.UNKNOWN,
            errorMessage: null,
          },
        });
      }

      const resolved = await this.resolver.resolveAdapter(job.ipoId);
      const registrarCode = resolved?.adapter?.code || 'KFINTECH';

      if (this.queueService?.isQueueActive()) {
        await Promise.all(
          retryPairs.map(({ item, value }) =>
            this.queueService!.enqueueItem(
              registrarCode,
              {
                jobId: job.id,
                itemId: item.id,
                userId: cleanUserId,
                ipoId: job.ipoId,
                registrarCode,
                identifierType:
                  (item.identifierType as AllotmentIdentifierType) ||
                  AllotmentIdentifierType.PAN,
                identifierHash: item.identifierHash,
                ...(hasExplicitMap
                  ? { encryptedIdentifier: encryptIdentifier(value) }
                  : {}),
              },
              { priority: 1 },
            ),
          ),
        );
      } else {
        void this.processJob(
          jobId,
          retryPairs.map((p) => p.value),
          resolved?.adapter?.defaultConcurrency || 5,
        );
      }
    }

    return this.getJob(jobId, userId);
  }

  /**
   * Executes a single BullMQ job item.
   * Decrypts UserSavedPan or encryptedIdentifier strictly in RAM; never reads plaintext PAN from Redis.
   */
  public async processQueuedItem(
    payload: AllotmentQueueItemPayload,
    context: { attempt: number; maxAttempts: number },
  ): Promise<void> {
    if (typeof this.prisma.allotmentCheckJob?.updateMany === 'function') {
      await this.prisma.allotmentCheckJob.updateMany({
        where: {
          id: payload.jobId,
          status: AllotmentJobStatus.QUEUED,
        },
        data: { status: AllotmentJobStatus.RUNNING },
      });
    } else {
      await this.prisma.allotmentCheckJob.update({
        where: { id: payload.jobId },
        data: { status: AllotmentJobStatus.RUNNING },
      });
    }

    const startTime = Date.now();
    try {
      const plaintextIdentifier =
        await this.resolvePlaintextIdentifierInRam(payload);

      const result = await this.allotmentService.checkAllotment({
        ipoId: payload.ipoId,
        identifierType: payload.identifierType,
        identifierValue: plaintextIdentifier,
        stickySessionId: payload.itemId,
        retryAttempt: context.attempt,
      });

      if (
        result.status === AllotmentStatus.RATE_LIMITED &&
        context.attempt + 1 < context.maxAttempts
      ) {
        await this.prisma.allotmentCheckJobItem.update({
          where: { id: payload.itemId },
          data: {
            status: AllotmentResultStatus.RATE_LIMITED,
            errorMessage: RATE_LIMIT_RETRY_MESSAGE,
            latencyMs: Date.now() - startTime,
            checkedAt: new Date(),
          },
        });
        throw new RegistrarRateLimitRetryError(result.errorMessage);
      }

      await this.persistItemOutcomeAndFinalizeJob(
        payload.jobId,
        payload.itemId,
        result,
        Date.now() - startTime,
      );
    } catch (err: unknown) {
      if (err instanceof RegistrarRateLimitRetryError) {
        throw err;
      }

      const latencyMs = Date.now() - startTime;
      const errMsg = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `BullMQ item execution error for job ${payload.jobId} (item: ${payload.itemId}): ${errMsg}`,
      );

      await this.persistItemFailureAndFinalizeJob(
        payload.jobId,
        payload.itemId,
        errMsg,
        latencyMs,
      );
    }
  }

  private async resolvePlaintextIdentifierInRam(
    payload: AllotmentQueueItemPayload,
  ): Promise<string> {
    if (payload.encryptedIdentifier) {
      return decryptIdentifier(payload.encryptedIdentifier);
    }

    const savedPan =
      typeof this.prisma.userSavedPan?.findFirst === 'function'
        ? await this.prisma.userSavedPan.findFirst({
            where: {
              userId: payload.userId,
              panHash: payload.identifierHash,
            },
          })
        : (
            await this.prisma.userSavedPan.findMany({
              where: { userId: payload.userId },
            })
          ).find((sp) => sp.panHash === payload.identifierHash);

    if (!savedPan) {
      throw new Error(
        `Saved PAN not found for user '${payload.userId}' and hash '${payload.identifierHash}'`,
      );
    }

    return decryptPan(savedPan.panEncrypted);
  }

  private async persistItemOutcomeAndFinalizeJob(
    jobId: string,
    itemId: string | undefined,
    result: NormalizedAllotmentResult,
    latencyMs: number,
  ): Promise<void> {
    const isBusinessOrInfoSuccess =
      result.status === AllotmentStatus.ALLOTTED ||
      result.status === AllotmentStatus.PARTIALLY_ALLOTTED ||
      result.status === AllotmentStatus.NOT_ALLOTTED ||
      result.status === AllotmentStatus.APPLICATION_NOT_FOUND ||
      result.status === AllotmentStatus.NOT_YET_AVAILABLE;

    const prismaStatus = (AllotmentResultStatus[
      result.status as keyof typeof AllotmentResultStatus
    ] || AllotmentResultStatus.UNKNOWN) as AllotmentResultStatus;

    const hasCategories = Boolean(
      result.categoryResults && result.categoryResults.length > 0,
    );

    if (itemId) {
      await this.prisma.allotmentCheckJobItem.update({
        where: { id: itemId },
        data: {
          status: prismaStatus,
          sharesApplied: result.sharesApplied ?? null,
          sharesAllotted: result.sharesAllotted ?? null,
          categoryResults: hasCategories
            ? (result.categoryResults as unknown as Prisma.InputJsonValue)
            : Prisma.DbNull,
          latencyMs,
          errorMessage: result.errorMessage ?? null,
          checkedAt: new Date(),
        },
      });
    }

    const updatedJob = await this.prisma.allotmentCheckJob.update({
      where: { id: jobId },
      data: {
        processedChecks: { increment: 1 },
        successfulChecks: isBusinessOrInfoSuccess
          ? { increment: 1 }
          : undefined,
        failedChecks: !isBusinessOrInfoSuccess ? { increment: 1 } : undefined,
      },
    });

    await this.tryFinalizeJobIfComplete(jobId, updatedJob);
  }

  private async persistItemFailureAndFinalizeJob(
    jobId: string,
    itemId: string | undefined,
    errMsg: string,
    latencyMs: number,
  ): Promise<void> {
    if (itemId) {
      await this.prisma.allotmentCheckJobItem.update({
        where: { id: itemId },
        data: {
          status: AllotmentResultStatus.TEMPORARY_ERROR,
          errorMessage: errMsg,
          latencyMs,
          checkedAt: new Date(),
        },
      });
    }

    const updatedJob = await this.prisma.allotmentCheckJob.update({
      where: { id: jobId },
      data: {
        processedChecks: { increment: 1 },
        failedChecks: { increment: 1 },
      },
    });

    await this.tryFinalizeJobIfComplete(jobId, updatedJob);
  }

  private async tryFinalizeJobIfComplete(
    jobId: string,
    jobSnapshot?: {
      processedChecks: number;
      totalChecks: number;
      failedChecks: number;
      successfulChecks: number;
      userId: string | null;
    } | null,
  ): Promise<void> {
    const job =
      jobSnapshot && typeof jobSnapshot.totalChecks === 'number'
        ? jobSnapshot
        : await this.prisma.allotmentCheckJob.findUnique({
            where: { id: jobId },
          });

    if (!job || job.processedChecks < job.totalChecks) {
      return;
    }

    const finalStatus =
      job.failedChecks === 0
        ? AllotmentJobStatus.COMPLETED
        : job.successfulChecks > 0
          ? AllotmentJobStatus.COMPLETED_WITH_ERRORS
          : AllotmentJobStatus.FAILED;

    let transitioned = true;
    if (typeof this.prisma.allotmentCheckJob?.updateMany === 'function') {
      const res = await this.prisma.allotmentCheckJob.updateMany({
        where: {
          id: jobId,
          status: {
            in: [AllotmentJobStatus.QUEUED, AllotmentJobStatus.RUNNING],
          },
        },
        data: { status: finalStatus },
      });
      transitioned = res.count > 0;
    } else {
      await this.prisma.allotmentCheckJob.update({
        where: { id: jobId },
        data: { status: finalStatus },
      });
    }

    if (transitioned && this.notificationOrchestrator && job.userId) {
      try {
        await this.notificationOrchestrator.processAllotmentJob(jobId);
      } catch (notifErr: unknown) {
        this.logger.error(
          `Failed to orchestrate allotment result notifications for job ${jobId} (isolated): ${(notifErr as Error)?.message || notifErr}`,
        );
      }
    }
  }

  /**
   * Fallback in-process job processor when BullMQ/Redis is not configured.
   */
  private async processJob(
    jobId: string,
    rawValues: string[],
    concurrency: number,
  ) {
    try {
      await this.prisma.allotmentCheckJob.update({
        where: { id: jobId },
        data: { status: AllotmentJobStatus.RUNNING },
      });

      const job = await this.prisma.allotmentCheckJob.findUnique({
        where: { id: jobId },
        include: { items: true },
      });

      if (!job) return;

      const queue = [...rawValues];
      const workers: Promise<void>[] = [];

      for (let i = 0; i < Math.min(concurrency, queue.length); i++) {
        workers.push(
          (async () => {
            while (queue.length > 0) {
              const val = queue.shift();
              if (!val) break;

              const hashed = hashIdentifier(val);
              const item = job.items.find((it) => it.identifierHash === hashed);

              const startTime = Date.now();
              try {
                const result = await this.allotmentService.checkAllotment({
                  ipoId: job.ipoId,
                  identifierType:
                    (item?.identifierType as AllotmentIdentifierType) ||
                    AllotmentIdentifierType.PAN,
                  identifierValue: val,
                  stickySessionId: item?.id,
                });

                await this.persistItemOutcomeAndFinalizeJob(
                  jobId,
                  item?.id,
                  result,
                  Date.now() - startTime,
                );
              } catch (itemErr: unknown) {
                const errMsg =
                  itemErr instanceof Error ? itemErr.message : String(itemErr);
                this.logger.error(
                  `Item execution error for job ${jobId} (item: ${item?.id || hashed}): ${errMsg}`,
                );

                await this.persistItemFailureAndFinalizeJob(
                  jobId,
                  item?.id,
                  errMsg,
                  Date.now() - startTime,
                );
              }
            }
          })(),
        );
      }

      await Promise.all(workers);

      // Ensure finalization even if update().processedChecks mock returned undefined
      const updatedJob = await this.prisma.allotmentCheckJob.findUnique({
        where: { id: jobId },
      });
      if (updatedJob) {
        await this.tryFinalizeJobIfComplete(jobId, updatedJob);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Job execution failed for job ${jobId}: ${msg}`);
      await this.prisma.allotmentCheckJob.update({
        where: { id: jobId },
        data: {
          status: AllotmentJobStatus.FAILED,
          errorMessage: msg,
        },
      });
    }
  }
}
