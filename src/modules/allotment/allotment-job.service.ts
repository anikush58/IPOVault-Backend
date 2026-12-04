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
  forceRefresh?: boolean;
}

const DEFINITIVE_REUSABLE_STATUSES: AllotmentResultStatus[] = [
  AllotmentResultStatus.ALLOTTED,
  AllotmentResultStatus.PARTIALLY_ALLOTTED,
  AllotmentResultStatus.NOT_ALLOTTED,
];

function isReusableCachedOutcome(
  status: AllotmentResultStatus,
  allotmentAvailableAt: Date | null | undefined,
  checkedAt: Date | null | undefined,
): boolean {
  if (DEFINITIVE_REUSABLE_STATUSES.includes(status)) {
    return true;
  }
  if (
    status === AllotmentResultStatus.APPLICATION_NOT_FOUND &&
    allotmentAvailableAt &&
    checkedAt
  ) {
    return checkedAt.getTime() >= allotmentAvailableAt.getTime();
  }
  return false;
}

function getStatusRank(status: AllotmentResultStatus): number {
  switch (status) {
    case AllotmentResultStatus.ALLOTTED:
    case AllotmentResultStatus.PARTIALLY_ALLOTTED:
      return 4;
    case AllotmentResultStatus.NOT_ALLOTTED:
      return 3;
    case AllotmentResultStatus.APPLICATION_NOT_FOUND:
    case AllotmentResultStatus.NOT_YET_AVAILABLE:
      return 2;
    default:
      return 1;
  }
}

function formatJobItemResponse(item: {
  id: string;
  maskedId: string;
  status: AllotmentResultStatus | string;
  sharesApplied?: number | null;
  sharesAllotted?: number | null;
  errorMessage?: string | null;
  checkedAt?: Date | null;
  categoryResults?: unknown;
}) {
  let categoryResults = item.categoryResults;
  let cleanErrorMessage = item.errorMessage ?? null;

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
    sharesApplied: item.sharesApplied ?? null,
    sharesAllotted: item.sharesAllotted ?? null,
    errorMessage: cleanErrorMessage,
    checkedAt: item.checkedAt ?? null,
    categoryResults: categoryResults || undefined,
  };
}

export interface CreateJobDispatchOptions {
  priority?: number;
  delayMs?: number;
}

@Injectable()
export class AllotmentJobService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AllotmentJobService.name);
  private readonly pendingFallbackTimers = new Set<NodeJS.Timeout>();
  private staleReaperStartupTimer: NodeJS.Timeout | null = null;
  private staleReaperInterval: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly resolver: RegistrarResolver,
    @Inject(forwardRef(() => AllotmentService))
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

    if (process.env.NODE_ENV !== 'test') {
      this.staleReaperStartupTimer = setTimeout(() => {
        this.staleReaperStartupTimer = null;
        void this.recoverStaleJobs();
      }, 15_000);
      this.staleReaperStartupTimer.unref?.();

      this.staleReaperInterval = setInterval(() => {
        void this.recoverStaleJobs();
      }, 10 * 60 * 1000);
      this.staleReaperInterval.unref?.();
    }
  }

  onModuleDestroy(): void {
    if (this.staleReaperStartupTimer) {
      clearTimeout(this.staleReaperStartupTimer);
      this.staleReaperStartupTimer = null;
    }
    if (this.staleReaperInterval) {
      clearInterval(this.staleReaperInterval);
      this.staleReaperInterval = null;
    }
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
      forceRefresh = false,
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
    const allotmentAvailableAt =
      (ipo as { allotmentResultAvailableAt?: Date | null })
        ?.allotmentResultAvailableAt ?? null;

    // Deduplicate target identifiers while preserving order
    const seenHashes = new Set<string>();
    const uniqueTargets: Array<{ value: string; hash: string }> = [];
    for (const val of targetValues) {
      const normalizedVal = val.trim().toUpperCase();
      const h = hashIdentifier(normalizedVal);
      if (!seenHashes.has(h)) {
        seenHashes.add(h);
        uniqueTargets.push({ value: normalizedVal, hash: h });
      }
    }

    // Reuse prior definitive Postgres results when forceRefresh is false so repeated
    // checks for the same (ipoId, PAN) do not re-hit registrars or overload queues.
    const cachedByHash = new Map<
      string,
      {
        status: AllotmentResultStatus;
        sharesApplied: number | null;
        sharesAllotted: number | null;
        categoryResults: Prisma.JsonValue | null;
        errorMessage: string | null;
        checkedAt: Date;
      }
    >();

    if (
      !forceRefresh &&
      typeof this.prisma.allotmentCheckJobItem?.findMany === 'function' &&
      uniqueTargets.length > 0
    ) {
      try {
        const priorItems = await this.prisma.allotmentCheckJobItem.findMany({
          where: {
            job: { ipoId: resolvedIpoId },
            identifierHash: { in: uniqueTargets.map((t) => t.hash) },
            status: {
              in: [
                ...DEFINITIVE_REUSABLE_STATUSES,
                ...(allotmentAvailableAt
                  ? [AllotmentResultStatus.APPLICATION_NOT_FOUND]
                  : []),
              ],
            },
          },
          orderBy: { checkedAt: 'desc' },
          take: uniqueTargets.length * 4,
        });

        for (const item of priorItems) {
          if (cachedByHash.has(item.identifierHash)) continue;
          if (
            isReusableCachedOutcome(
              item.status,
              allotmentAvailableAt,
              item.checkedAt,
            )
          ) {
            cachedByHash.set(item.identifierHash, {
              status: item.status,
              sharesApplied: item.sharesApplied ?? null,
              sharesAllotted: item.sharesAllotted ?? null,
              categoryResults: item.categoryResults ?? null,
              errorMessage: item.errorMessage ?? null,
              checkedAt: item.checkedAt ?? new Date(),
            });
          }
        }
      } catch (cacheLookupErr: unknown) {
        this.logger.debug(
          `Skipped prior item cache lookup for IPO ${resolvedIpoId}: ${(cacheLookupErr as Error)?.message || cacheLookupErr}`,
        );
      }
    }

    const uncachedTargets = uniqueTargets.filter(
      (t) => !cachedByHash.has(t.hash),
    );
    const cachedCount = uniqueTargets.length - uncachedTargets.length;
    const allCachedComplete = uncachedTargets.length === 0;

    // Create persistent job record bound to authenticated userId and resolved ipoId
    const job = await this.prisma.allotmentCheckJob.create({
      data: {
        ipoId: resolvedIpoId,
        userId: cleanUserId,
        status: allCachedComplete
          ? AllotmentJobStatus.COMPLETED
          : AllotmentJobStatus.QUEUED,
        totalChecks: uniqueTargets.length,
        processedChecks: cachedCount,
        successfulChecks: cachedCount,
        failedChecks: 0,
        items: {
          create: uniqueTargets.map(({ value, hash }) => {
            const cached = cachedByHash.get(hash);
            if (cached) {
              return {
                identifierType:
                  identifierType as unknown as import('@prisma/client').AllotmentIdentifierType,
                identifierHash: hash,
                maskedId: maskIdentifier(value, identifierType),
                status: cached.status,
                sharesApplied: cached.sharesApplied,
                sharesAllotted: cached.sharesAllotted,
                categoryResults:
                  cached.categoryResults !== null &&
                  cached.categoryResults !== undefined
                    ? (cached.categoryResults as unknown as Prisma.InputJsonValue)
                    : Prisma.DbNull,
                errorMessage: cached.errorMessage,
                checkedAt: cached.checkedAt,
              };
            }
            return {
              identifierType:
                identifierType as unknown as import('@prisma/client').AllotmentIdentifierType,
              identifierHash: hash,
              maskedId: maskIdentifier(value, identifierType),
              status: AllotmentResultStatus.UNKNOWN,
            };
          }),
        },
      },
      include: {
        items: true,
      },
    });

    if (allCachedComplete) {
      this.logger.log(
        `Fulfilled bulk allotment job ${job.id} for IPO ${ipoId} purely from ${cachedCount} cached results (User: ${cleanUserId})`,
      );
      if (this.notificationOrchestrator) {
        try {
          await this.notificationOrchestrator.processAllotmentJob(job.id);
        } catch (notifErr: unknown) {
          this.logger.error(
            `Failed to orchestrate cached allotment notifications for job ${job.id} (isolated): ${(notifErr as Error)?.message || notifErr}`,
          );
        }
      }
      return job;
    }

    this.logger.log(
      `Created bulk allotment job ${job.id} for IPO ${ipoId} (User: ${cleanUserId}, ${uncachedTargets.length} live + ${cachedCount} cached)`,
    );

    const priority = dispatchOptions?.priority ?? 1;
    const delayMs = dispatchOptions?.delayMs ?? 0;
    const uncachedHashes = new Set(uncachedTargets.map((t) => t.hash));
    const uncachedValues = uncachedTargets.map((t) => t.value);

    if (this.queueService?.isQueueActive()) {
      const encryptedByHash = new Map<string, string>();
      if (hasExplicitValues) {
        for (const t of uncachedTargets) {
          encryptedByHash.set(t.hash, encryptIdentifier(t.value));
        }
      }

      const itemsToQueue = (job.items || []).filter((item) =>
        uncachedHashes.has(item.identifierHash),
      );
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
            ...(forceRefresh ? { forceRefresh: true } : {}),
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
          void this.processJob(job.id, uncachedValues, concurrency, forceRefresh);
        }, delayMs);
        timer.unref?.();
        this.pendingFallbackTimers.add(timer);
      } else {
        void this.processJob(job.id, uncachedValues, concurrency, forceRefresh);
      }
    }

    return job;
  }

  /**
   * Returns the authenticated user's latest deduplicated saved allotment results
   * per identifier for the given IPO so returning to an already-checked IPO loads instantly.
   */
  async getLatestIpoResults(ipoId: string, userId: string) {
    if (!userId || typeof userId !== 'string' || !userId.trim()) {
      throw new AppException(
        ErrorCode.UNAUTHORIZED,
        'Authentication is required to view saved allotment results',
        401,
      );
    }
    const cleanUserId = userId.trim();

    let resolvedIpoId = ipoId;
    const directIpo = await this.prisma.ipo
      .findUnique({ where: { id: ipoId }, select: { id: true } })
      .catch(() => null);
    if (directIpo?.id) {
      resolvedIpoId = directIpo.id;
    } else if (typeof this.prisma.ipo.findFirst === 'function') {
      const fuzzyIpo = await this.prisma.ipo.findFirst({
        where: {
          OR: [
            { symbol: { equals: ipoId, mode: 'insensitive' } },
            {
              company: {
                displayName: { contains: ipoId, mode: 'insensitive' },
              },
            },
          ],
        },
        select: { id: true },
      });
      if (fuzzyIpo?.id) {
        resolvedIpoId = fuzzyIpo.id;
      }
    }

    const jobs = await this.prisma.allotmentCheckJob.findMany({
      where: {
        userId: cleanUserId,
        ipoId: resolvedIpoId,
      },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });

    const latestByHash = new Map<
      string,
      (typeof jobs)[number]['items'][number]
    >();
    for (const job of jobs) {
      for (const item of job.items || []) {
        const existing = latestByHash.get(item.identifierHash);
        if (!existing) {
          latestByHash.set(item.identifierHash, item);
          continue;
        }
        const existingRank = getStatusRank(existing.status);
        const candidateRank = getStatusRank(item.status);
        if (candidateRank > existingRank) {
          latestByHash.set(item.identifierHash, item);
        } else if (candidateRank === existingRank) {
          const existingTs = existing.checkedAt
            ? existing.checkedAt.getTime()
            : 0;
          const candidateTs = item.checkedAt ? item.checkedAt.getTime() : 0;
          if (candidateTs > existingTs) {
            latestByHash.set(item.identifierHash, item);
          }
        }
      }
    }

    const items = Array.from(latestByHash.values()).map((it) =>
      formatJobItemResponse(it),
    );
    const latestCheckedMs = items.reduce((max, it) => {
      const ts = it.checkedAt ? new Date(it.checkedAt).getTime() : 0;
      return ts > max ? ts : max;
    }, 0);

    return {
      ipoId: resolvedIpoId,
      jobId: jobs[0]?.id ?? null,
      status: jobs[0]?.status ?? null,
      lastCheckedAt:
        latestCheckedMs > 0 ? new Date(latestCheckedMs).toISOString() : null,
      items,
    };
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
      items: items.map((item) => formatJobItemResponse(item)),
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
   * Recovers jobs stranded in QUEUED or RUNNING (e.g. after in-memory timer loss on restart)
   * by closing uncompleted items as TEMPORARY_ERROR and triggering fallback notifications.
   */
  public async recoverStaleJobs(
    maxAgeMs: number = 15 * 60 * 1000,
  ): Promise<number> {
    if (typeof this.prisma.allotmentCheckJob?.findMany !== 'function') {
      return 0;
    }

    const staleBefore = new Date(Date.now() - maxAgeMs);
    try {
      const staleJobs = await this.prisma.allotmentCheckJob.findMany({
        where: {
          status: {
            in: [AllotmentJobStatus.QUEUED, AllotmentJobStatus.RUNNING],
          },
          updatedAt: { lt: staleBefore },
        },
        include: { items: true },
        take: 50,
      });

      let recoveredCount = 0;
      const now = new Date();
      for (const job of staleJobs) {
        const items = job.items || [];
        const unfinishedIds = items
          .filter(
            (it) =>
              it.status === AllotmentResultStatus.UNKNOWN ||
              it.status === AllotmentResultStatus.RATE_LIMITED,
          )
          .map((it) => it.id);

        if (
          unfinishedIds.length > 0 &&
          typeof this.prisma.allotmentCheckJobItem?.updateMany === 'function'
        ) {
          await this.prisma.allotmentCheckJobItem.updateMany({
            where: { id: { in: unfinishedIds } },
            data: {
              status: AllotmentResultStatus.TEMPORARY_ERROR,
              errorMessage:
                'Allotment check interrupted or timed out before completion',
              checkedAt: now,
            },
          });
        }

        const successStatuses = new Set<AllotmentResultStatus>([
          AllotmentResultStatus.ALLOTTED,
          AllotmentResultStatus.PARTIALLY_ALLOTTED,
          AllotmentResultStatus.NOT_ALLOTTED,
          AllotmentResultStatus.APPLICATION_NOT_FOUND,
          AllotmentResultStatus.NOT_YET_AVAILABLE,
        ]);

        const successfulChecks = items.filter((it) =>
          successStatuses.has(it.status),
        ).length;
        const failedChecks = Math.max(0, items.length - successfulChecks);
        const totalChecks = Math.max(job.totalChecks, items.length);
        const finalStatus =
          failedChecks === 0
            ? AllotmentJobStatus.COMPLETED
            : successfulChecks > 0
              ? AllotmentJobStatus.COMPLETED_WITH_ERRORS
              : AllotmentJobStatus.FAILED;

        let transitioned = true;
        if (typeof this.prisma.allotmentCheckJob?.updateMany === 'function') {
          const res = await this.prisma.allotmentCheckJob.updateMany({
            where: {
              id: job.id,
              status: {
                in: [AllotmentJobStatus.QUEUED, AllotmentJobStatus.RUNNING],
              },
            },
            data: {
              status: finalStatus,
              processedChecks: totalChecks,
              successfulChecks,
              failedChecks,
            },
          });
          transitioned = res.count > 0;
        } else {
          await this.prisma.allotmentCheckJob.update({
            where: { id: job.id },
            data: {
              status: finalStatus,
              processedChecks: totalChecks,
              successfulChecks,
              failedChecks,
            },
          });
        }

        if (transitioned) {
          recoveredCount++;
          if (this.notificationOrchestrator && job.userId) {
            try {
              await this.notificationOrchestrator.processAllotmentJob(job.id);
            } catch (notifErr: unknown) {
              this.logger.error(
                `Failed to notify stale recovered job ${job.id} (isolated): ${(notifErr as Error)?.message || notifErr}`,
              );
            }
          }
        }
      }

      if (recoveredCount > 0) {
        this.logger.warn(
          `[AllotmentJobReaper] Recovered ${recoveredCount} stale allotment check jobs`,
        );
      }

      return recoveredCount;
    } catch (err: unknown) {
      this.logger.debug(
        `Stale allotment job recovery skipped: ${(err as Error)?.message || err}`,
      );
      return 0;
    }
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
        forceRefresh: payload.forceRefresh,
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
    forceRefresh = false,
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
                  forceRefresh,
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
