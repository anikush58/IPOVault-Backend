import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { DiscoveryQualityGateService } from '../discovery/discovery-quality-gate.service';
import {
  AllotmentObservationContext,
  IpoNotificationContext,
  NotificationEventGenerator,
} from './notification-event.generator';
import { NotificationRepository } from './notification.repository';
import {
  buildAllotmentResultDeduplicationKey,
  buildIpoAllotmentOutDeduplicationKey,
  CreateNotificationInput,
} from './notification.types';
import { NotificationTemplateKey } from './notification-template.catalog';
import {
  NotificationTemplateDispatchHandle,
  NotificationTemplateService,
} from './notification-template.service';

export interface OrchestrationResult {
  evaluatedCount: number;
  createdCount: number;
  suppressedCount: number;
}

@Injectable()
export class NotificationOrchestratorService {
  private readonly logger = new Logger(NotificationOrchestratorService.name);
  private readonly inFlightAllotmentOutByIpo = new Map<
    string,
    Promise<OrchestrationResult>
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly repository: NotificationRepository,
    private readonly generator: NotificationEventGenerator,
    private readonly qualityGateService: DiscoveryQualityGateService,
    @Optional() private readonly templateService?: NotificationTemplateService,
  ) {}

  private buildCommonTemplateVars(
    ipo: IpoNotificationContext,
  ): Record<string, string | number | null | undefined> {
    return {
      companyName: ipo.companyName,
      symbol: ipo.symbol ?? '',
      symbolText: ipo.symbol ? ` (${ipo.symbol})` : '',
    };
  }

  private async prepareDispatch(
    key: NotificationTemplateKey,
  ): Promise<NotificationTemplateDispatchHandle> {
    if (!this.templateService) {
      return { suppressed: false, apply: (input) => input };
    }
    return this.templateService.prepareTemplateDispatch(key);
  }

  /**
   * Evaluates IPO lifecycle events (OPEN, CLOSE, LISTING) and generates user-scoped notifications.
   * Failure isolated: errors log diagnostics without throwing.
   */
  async processLifecycleEvents(options?: {
    ipoId?: string;
    userId?: string;
    targetUserIds?: string[];
    eventTypes?: Array<'OPEN' | 'CLOSE' | 'LISTING'>;
  }): Promise<OrchestrationResult> {
    const result: OrchestrationResult = {
      evaluatedCount: 0,
      createdCount: 0,
      suppressedCount: 0,
    };

    try {
      const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      const events = await this.prisma.ipoLifecycleEvent.findMany({
        where: {
          ...(options?.ipoId ? { ipoId: options.ipoId } : {}),
          ...(options?.eventTypes && options.eventTypes.length > 0
            ? { eventType: { in: options.eventTypes } }
            : {}),
          // When scanning system-wide without an explicit ipoId, skip old historical events
          ...(!options?.ipoId ? { eventDate: { gte: twoDaysAgo } } : {}),
        },
        include: {
          ipo: {
            include: { company: true },
          },
        },
      });

      if (events.length === 0) {
        return result;
      }

      const targetUsers = await this.resolveTargetUserIds(options);
      if (targetUsers.length === 0) {
        this.logger.debug('No target users found for lifecycle notification evaluation');
        return result;
      }

      const evalDate = new Date();

      for (const event of events) {
        if (!event.ipo) continue;
        const rawPubStatus = (event.ipo as { publicationStatus?: string }).publicationStatus;
        if (rawPubStatus && rawPubStatus !== 'PUBLISHED') {
          continue;
        }
        const ipoContext: IpoNotificationContext = {
          id: event.ipo.id,
          companyName: event.ipo.company.displayName || event.ipo.company.legalName,
          symbol: event.ipo.symbol,
          status: event.ipo.status,
          lotSize: event.ipo.lotSize,
          priceBandHigh: event.ipo.priceBandHigh ? Number(event.ipo.priceBandHigh) : null,
        };

        const lifecycleTplKey =
          event.eventType === 'OPEN'
            ? NotificationTemplateKey.IPO_OPENED
            : event.eventType === 'CLOSE'
              ? NotificationTemplateKey.IPO_CLOSED
              : event.eventType === 'LISTING'
                ? NotificationTemplateKey.IPO_LISTING_SOON
                : null;
        const dispatch = lifecycleTplKey
          ? await this.prepareDispatch(lifecycleTplKey)
          : { suppressed: false, apply: (i: CreateNotificationInput) => i };
        if (dispatch.suppressed) {
          continue;
        }
        const eventDateIso = event.eventDate.toISOString().split('T')[0];

        for (const userId of targetUsers) {
          result.evaluatedCount++;
          const generated = this.generator.generateLifecycleNotification(
            userId,
            ipoContext,
            event,
            evalDate,
          );

          if (!generated) {
            continue;
          }

          const input = dispatch.apply(generated, {
            ...this.buildCommonTemplateVars(ipoContext),
            eventDate: eventDateIso,
          });

          const created = await this.repository.createNotification(input);
          if (created) {
            result.createdCount++;
            this.logger.log(
              `Generated ${input.type} notification for user ${userId} (IPO ${ipoContext.id})`,
            );
          } else {
            result.suppressedCount++;
          }
        }
      }
    } catch (err: unknown) {
      this.logger.error(
        `Lifecycle notification orchestration failure: ${(err as Error).message}`,
        (err as Error).stack,
      );
    }

    return result;
  }

  /**
   * Evaluates IPO data change events (IpoChangeEvent) and generates user-scoped notifications.
   * Failure isolated: errors log diagnostics without throwing.
   */
  async processChangeEvents(options?: {
    ipoId?: string;
    userId?: string;
    targetUserIds?: string[];
    limit?: number;
  }): Promise<OrchestrationResult> {
    const result: OrchestrationResult = {
      evaluatedCount: 0,
      createdCount: 0,
      suppressedCount: 0,
    };

    try {
      const changeEvents = await this.prisma.ipoChangeEvent.findMany({
        where: options?.ipoId ? { ipoId: options.ipoId } : {},
        orderBy: { detectedAt: 'desc' },
        take: options?.limit || 50,
        include: {
          ipo: {
            include: { company: true },
          },
        },
      });

      if (changeEvents.length === 0) {
        return result;
      }

      const targetUsers = await this.resolveTargetUserIds(options);
      if (targetUsers.length === 0) {
        return result;
      }

      const dispatch = await this.prepareDispatch(
        NotificationTemplateKey.IPO_DATA_CHANGED,
      );
      if (dispatch.suppressed) {
        return result;
      }

      for (const changeEvent of changeEvents) {
        const ipoContext: IpoNotificationContext = {
          id: changeEvent.ipo.id,
          companyName:
            changeEvent.ipo.company.displayName || changeEvent.ipo.company.legalName,
          symbol: changeEvent.ipo.symbol,
        };

        for (const userId of targetUsers) {
          result.evaluatedCount++;
          const generated = this.generator.generateDataChangeNotification(
            userId,
            ipoContext,
            changeEvent,
          );
          const input = dispatch.apply(generated, {
            ...this.buildCommonTemplateVars(ipoContext),
            fieldName: changeEvent.fieldName,
            oldValue: changeEvent.oldValue ?? 'N/A',
            newValue: changeEvent.newValue ?? 'N/A',
          });

          const created = await this.repository.createNotification(input);
          if (created) {
            result.createdCount++;
            this.logger.log(
              `Generated IPO_DATA_CHANGED notification for user ${userId} (changeEvent ${changeEvent.id})`,
            );
          } else {
            result.suppressedCount++;
          }
        }
      }
    } catch (err: unknown) {
      this.logger.error(
        `Data change notification orchestration failure: ${(err as Error).message}`,
        (err as Error).stack,
      );
    }

    return result;
  }

  /**
   * Evaluates IPO Quality Gate state via DiscoveryQualityGateService and generates quality warning notifications.
   * Triggers ONLY for NEEDS_REVIEW or INCOMPLETE states.
   * Failure isolated: errors log diagnostics without throwing.
   */
  async processQualityGate(options: {
    ipoId: string;
    userId?: string;
    targetUserIds?: string[];
  }): Promise<OrchestrationResult> {
    const result: OrchestrationResult = {
      evaluatedCount: 0,
      createdCount: 0,
      suppressedCount: 0,
    };

    try {
      const report = await this.qualityGateService.evaluateQualityGate(
        this.prisma,
        options.ipoId,
      );

      // Notify ONLY for actionable quality conditions: NEEDS_REVIEW or INCOMPLETE
      if (report.status !== 'NEEDS_REVIEW' && report.status !== 'INCOMPLETE') {
        this.logger.debug(
          `Quality gate status for IPO ${options.ipoId} is ${report.status} (no notification required)`,
        );
        return result;
      }

      const ipo = await this.prisma.ipo.findUnique({
        where: { id: options.ipoId },
        include: { company: true },
      });

      if (!ipo) {
        return result;
      }

      const ipoContext: IpoNotificationContext = {
        id: ipo.id,
        companyName: ipo.company.displayName || ipo.company.legalName,
        symbol: ipo.symbol,
      };

      const primaryReason =
        report.blockers[0]?.message ||
        report.warnings[0]?.message ||
        `IPO data status is ${report.status}`;

      const targetUsers = await this.resolveTargetUserIds(options);
      if (targetUsers.length === 0) {
        return result;
      }

      const dispatch = await this.prepareDispatch(
        NotificationTemplateKey.IPO_DATA_QUALITY_WARNING,
      );
      if (dispatch.suppressed) {
        return result;
      }

      for (const userId of targetUsers) {
        result.evaluatedCount++;
        const generated = this.generator.generateQualityWarningNotification(
          userId,
          ipoContext,
          report.status,
          primaryReason,
        );
        const input = dispatch.apply(generated, {
          ...this.buildCommonTemplateVars(ipoContext),
          qualityCondition: report.status,
          reason: primaryReason,
        });

        const created = await this.repository.createNotification(input);
        if (created) {
          result.createdCount++;
          this.logger.log(
            `Generated IPO_DATA_QUALITY_WARNING notification for user ${userId} (IPO ${ipo.id})`,
          );
        } else {
          result.suppressedCount++;
        }
      }
    } catch (err: unknown) {
      this.logger.error(
        `Quality gate notification orchestration failure: ${(err as Error).message}`,
        (err as Error).stack,
      );
    }

    return result;
  }

  /**
   * Evaluates a definitive allotment observation (AllotmentCheckJobItem) for job owner user.
   * Triggers ONLY for ALLOTTED, PARTIALLY_ALLOTTED, NOT_ALLOTTED. Excludes UNKNOWN, FAILED, and transient statuses.
   * Failure isolated: errors log diagnostics without throwing.
   */
  async processAllotmentObservation(
    jobItemId: string,
  ): Promise<OrchestrationResult> {
    const result: OrchestrationResult = {
      evaluatedCount: 0,
      createdCount: 0,
      suppressedCount: 0,
    };

    try {
      const item = await this.prisma.allotmentCheckJobItem.findUnique({
        where: { id: jobItemId },
        include: {
          job: {
            include: {
              ipo: {
                include: { company: true },
              },
            },
          },
        },
      });

      if (!item || !item.job) {
        return result;
      }

      const userId = item.job.userId;
      if (!userId || userId.trim() === '') {
        this.logger.debug(
          `Allotment job item ${jobItemId} has no associated userId (anonymous check, skipping notification)`,
        );
        return result;
      }

      result.evaluatedCount++;

      const ipoContext: IpoNotificationContext = {
        id: item.job.ipo.id,
        companyName:
          item.job.ipo.company.displayName || item.job.ipo.company.legalName,
        symbol: item.job.ipo.symbol,
      };

      const obsContext: AllotmentObservationContext = {
        id: item.id,
        jobId: item.job.id,
        ipoId: item.job.ipo.id,
        status: item.status,
        sharesApplied: item.sharesApplied,
        sharesAllotted: item.sharesAllotted,
        maskedId: item.maskedId,
      };

      const generatedObs = this.generator.generateAllotmentResultNotification(
        userId,
        ipoContext,
        obsContext,
      );

      if (!generatedObs) {
        // Non-definitive status (e.g. UNKNOWN, FAILED, RATE_LIMITED) -> excluded
        this.logger.debug(
          `Allotment status ${item.status} for item ${jobItemId} is not definitive (skipping notification)`,
        );
        return result;
      }

      const obsTplKey =
        item.status === 'PARTIALLY_ALLOTTED'
          ? NotificationTemplateKey.ALLOTMENT_PARTIALLY_ALLOTTED
          : NotificationTemplateKey.ALLOTMENT_ALLOTTED;
      const dispatch = await this.prepareDispatch(obsTplKey);
      if (dispatch.suppressed) {
        result.suppressedCount++;
        return result;
      }
      const input = dispatch.apply(generatedObs, {
        ...this.buildCommonTemplateVars(ipoContext),
        sharesAllotted: obsContext.sharesAllotted ?? 'N/A',
        sharesApplied: obsContext.sharesApplied ?? 'N/A',
      });

      const created = await this.repository.createNotification(input);
      if (created) {
        result.createdCount++;
        this.logger.log(
          `Generated ALLOTTED_RESULT_AVAILABLE notification for user ${userId} (jobItem ${jobItemId})`,
        );
      } else {
        result.suppressedCount++;
      }
    } catch (err: unknown) {
      this.logger.error(
        `Allotment observation notification orchestration failure: ${(err as Error).message}`,
        (err as Error).stack,
      );
    }

    return result;
  }

  /**
   * Evaluates a completed AllotmentCheckJob and emits AT MOST ONE notification per (userId, ipoId),
   * and ONLY when >= 1 PAN/account received allotment (ALLOTTED or PARTIALLY_ALLOTTED).
   * Suppresses all NOT_ALLOTTED and per-PAN duplicate notifications.
   */
  async processAllotmentJob(jobId: string): Promise<OrchestrationResult> {
    const totalResult: OrchestrationResult = {
      evaluatedCount: 0,
      createdCount: 0,
      suppressedCount: 0,
    };

    try {
      const job = await this.prisma.allotmentCheckJob.findUnique({
        where: { id: jobId },
        include: {
          items: true,
          ipo: {
            include: { company: true },
          },
        },
      });

      if (!job || !job.items || job.items.length === 0) {
        return totalResult;
      }

      totalResult.evaluatedCount = job.items.length;

      const userId = job.userId?.trim();
      if (!userId) {
        this.logger.debug(
          `Allotment job ${jobId} has no associated userId (skipping notification)`,
        );
        return totalResult;
      }

      const ipoRecord =
        (job as { ipo?: { id: string; symbol?: string | null; company?: { displayName?: string | null; legalName?: string | null } } }).ipo ??
        (await this.prisma.ipo.findUnique({
          where: { id: job.ipoId },
          include: { company: true },
        }));

      if (!ipoRecord) {
        return totalResult;
      }

      const ipoContext: IpoNotificationContext = {
        id: ipoRecord.id,
        companyName:
          ipoRecord.company?.displayName ||
          ipoRecord.company?.legalName ||
          ipoRecord.symbol ||
          'IPO',
        symbol: ipoRecord.symbol,
      };

      const obsContexts: AllotmentObservationContext[] = job.items.map((item) => ({
        id: item.id,
        jobId: job.id,
        ipoId: ipoRecord.id,
        status: item.status,
        sharesApplied: item.sharesApplied,
        sharesAllotted: item.sharesAllotted,
        maskedId: item.maskedId,
      }));

      const summaryInput =
        this.generator.generateJobAllotmentSummaryNotification(
          userId,
          ipoContext,
          obsContexts,
        );

      if (!summaryInput) {
        // Fallback: if automated check could not complete cleanly due to CAPTCHA, unsupported registrar,
        // or transient/upstream failure, emit one "IPO Allotment Out" prompt so the user knows to check.
        const hasManualFallbackFailure = job.items.some(
          (it) =>
            it.status === 'CAPTCHA_REQUIRED' ||
            it.status === 'REGISTRAR_UNSUPPORTED' ||
            it.status === 'REGISTRAR_UNRESOLVED' ||
            it.status === 'TEMPORARY_ERROR' ||
            it.status === 'SOURCE_UNAVAILABLE' ||
            it.status === 'SOURCE_RESPONSE_INVALID' ||
            it.status === 'RATE_LIMITED' ||
            it.status === 'UNKNOWN',
        );
        if (hasManualFallbackFailure) {
          const outDedupeKey = buildIpoAllotmentOutDeduplicationKey(ipoRecord.id);
          const resultDedupeKey = buildAllotmentResultDeduplicationKey(ipoRecord.id);
          const alreadyNotified =
            typeof (this.prisma.notification as { findFirst?: unknown })?.findFirst ===
            'function'
              ? await this.prisma.notification.findFirst({
                  where: {
                    userId,
                    deduplicationKey: { in: [outDedupeKey, resultDedupeKey] },
                  },
                  select: { id: true },
                })
              : null;

          if (alreadyNotified) {
            totalResult.suppressedCount = 1;
            return totalResult;
          }

          const outDispatch = await this.prepareDispatch(
            NotificationTemplateKey.IPO_ALLOTMENT_OUT,
          );
          if (outDispatch.suppressed) {
            totalResult.suppressedCount = 1;
            return totalResult;
          }
          const outFallback = outDispatch.apply(
            this.generator.generateAllotmentOutNotification(userId, ipoContext),
            this.buildCommonTemplateVars(ipoContext),
          );
          const fallbackCreated = await this.repository.createNotification(outFallback);
          if (fallbackCreated) {
            totalResult.createdCount = 1;
          } else {
            totalResult.suppressedCount = 1;
          }
          return totalResult;
        }

        this.logger.debug(
          `Allotment job ${jobId} had 0 winning PANs across ${job.items.length} checks (no notification emitted)`,
        );
        return totalResult;
      }

      const wonObs = obsContexts.filter(
        (obs) => obs.status === 'ALLOTTED' || obs.status === 'PARTIALLY_ALLOTTED',
      );
      const summaryTplKey =
        wonObs.length > 1
          ? NotificationTemplateKey.ALLOTMENT_MULTI_ACCOUNT_WON
          : wonObs[0]?.status === 'PARTIALLY_ALLOTTED'
            ? NotificationTemplateKey.ALLOTMENT_PARTIALLY_ALLOTTED
            : NotificationTemplateKey.ALLOTMENT_ALLOTTED;
      const summaryDispatch = await this.prepareDispatch(summaryTplKey);
      if (summaryDispatch.suppressed) {
        totalResult.suppressedCount = 1;
        return totalResult;
      }
      const totalSharesWon = wonObs.reduce(
        (sum, obs) => sum + (obs.sharesAllotted ?? 0),
        0,
      );
      const finalSummaryInput = summaryDispatch.apply(summaryInput, {
        ...this.buildCommonTemplateVars(ipoContext),
        sharesAllotted: wonObs[0]?.sharesAllotted ?? 'N/A',
        sharesApplied: wonObs[0]?.sharesApplied ?? 'N/A',
        allottedCount: wonObs.length,
        totalSharesAllotted: totalSharesWon,
        totalSharesText:
          totalSharesWon > 0 ? ` (${totalSharesWon} shares)` : '',
      });

      const created = await this.repository.createNotification(finalSummaryInput);
      if (created) {
        totalResult.createdCount = 1;
        this.logger.log(
          `Generated single ALLOTTED summary notification for user ${userId} (job ${jobId}, IPO ${ipoRecord.id})`,
        );
      } else {
        totalResult.suppressedCount = 1;
      }
    } catch (err: unknown) {
      this.logger.error(
        `Allotment job notification orchestration failure: ${(err as Error).message}`,
        (err as Error).stack,
      );
    }

    return totalResult;
  }

  /**
   * Evaluates and triggers system push notification when an IPO's allotment result
   * is first detected as available (ALLOTMENT_OUT / ALLOTMENT_COMPLETED).
   *
   * Targeted delivery: Only users with an active application/investment relationship
   * (IpoInvestment, AllotmentCheckJob, or saved PAN with check log) receive this notification.
   * When `excludeAutoCheckedProUsers` is true, Pro users who have saved PANs are excluded
   * from "Allotment Out" because they are queued for automated checking instead and will
   * only be notified once if >= 1 PAN wins allotment. Free/Non-Pro users only receive
   * "Allotment Out".
   *
   * Restart & duplicate safe: Uses persistent PostgreSQL unique constraint on (userId, deduplicationKey).
   * Failure isolated: errors log diagnostics without throwing.
   */
  async processAllotmentOutEvent(
    ipoId: string,
    options?: { excludeAutoCheckedProUsers?: boolean },
  ): Promise<OrchestrationResult> {
    const excludeAutoCheckedPro = options?.excludeAutoCheckedProUsers ?? true;
    const inflightKey = `${ipoId}:${excludeAutoCheckedPro ? 'pro_excl' : 'all'}`;
    const existingFlight = this.inFlightAllotmentOutByIpo.get(inflightKey);
    if (existingFlight) {
      return existingFlight;
    }

    const promise = this.runProcessAllotmentOutEvent(
      ipoId,
      excludeAutoCheckedPro,
    ).finally(() => {
      this.inFlightAllotmentOutByIpo.delete(inflightKey);
    });

    this.inFlightAllotmentOutByIpo.set(inflightKey, promise);
    return promise;
  }

  private async runProcessAllotmentOutEvent(
    ipoId: string,
    excludeAutoCheckedPro: boolean,
  ): Promise<OrchestrationResult> {
    const result: OrchestrationResult = {
      evaluatedCount: 0,
      createdCount: 0,
      suppressedCount: 0,
    };

    try {
      const ipo = await this.prisma.ipo.findUnique({
        where: { id: ipoId },
        include: { company: true },
      });

      if (!ipo) {
        this.logger.warn(`processAllotmentOutEvent: IPO ${ipoId} not found`);
        return result;
      }

      // Safety check: Only trigger when actual availability has been detected or status is completed
      if (!ipo.allotmentResultAvailableAt && ipo.status !== 'ALLOTMENT_COMPLETED') {
        this.logger.debug(
          `processAllotmentOutEvent: Skipped for IPO ${ipoId} (allotment not yet confirmed available)`,
        );
        return result;
      }

      // Query eligible users with relevant applications, investments, or check activity for this IPO
      const prismaAny = this.prisma as unknown as {
        userIpoApplication?: {
          findMany?: (args: unknown) => Promise<Array<{ userId?: string | null }>>;
        };
        ipoApplication?: {
          findMany?: (args: unknown) => Promise<Array<{ userId?: string | null }>>;
        };
      };

      const [investments, checkJobs, checkLogs, syncedApps, legacyApps] =
        await Promise.all([
          this.prisma.ipoInvestment.findMany({
            where: { ipoId },
            select: { brokerAccount: { select: { userId: true } } },
          }),
          this.prisma.allotmentCheckJob.findMany({
            where: { ipoId, userId: { not: null } },
            select: { userId: true },
            distinct: ['userId'],
          }),
          this.prisma.allotmentCheckLog.findMany({
            where: { ipoId },
            select: { identifierHash: true },
            distinct: ['identifierHash'],
          }),
          typeof prismaAny.userIpoApplication?.findMany === 'function'
            ? prismaAny.userIpoApplication
                .findMany({
                  where: { ipoId, status: 'APPLIED' },
                  select: { userId: true },
                })
                .catch(() => [])
            : Promise.resolve([]),
          typeof prismaAny.ipoApplication?.findMany === 'function'
            ? prismaAny.ipoApplication
                .findMany({
                  where: {
                    ipoId,
                    status: { in: ['Applied', 'APPLIED', 'ACTIVE'] },
                  },
                  select: { userId: true },
                })
                .catch(() => [])
            : Promise.resolve([]),
        ]);

      let panLogUsers: { userId: string }[] = [];
      const hashes = checkLogs
        .map((l) => l.identifierHash)
        .filter((h): h is string => Boolean(h));

      if (hashes.length > 0) {
        panLogUsers = await this.prisma.userSavedPan.findMany({
          where: { panHash: { in: hashes } },
          select: { userId: true },
          distinct: ['userId'],
        });
      }

      const eligibleUserIds = new Set<string>();
      for (const app of syncedApps) {
        if (app?.userId) {
          eligibleUserIds.add(app.userId);
        }
      }
      for (const app of legacyApps) {
        if (app?.userId) {
          eligibleUserIds.add(app.userId);
        }
      }
      for (const inv of investments) {
        if (inv.brokerAccount?.userId) {
          eligibleUserIds.add(inv.brokerAccount.userId);
        }
      }
      for (const job of checkJobs) {
        if (job.userId) {
          eligibleUserIds.add(job.userId);
        }
      }
      for (const pan of panLogUsers) {
        if (pan.userId) {
          eligibleUserIds.add(pan.userId);
        }
      }

      if (eligibleUserIds.size === 0) {
        this.logger.debug(
          `processAllotmentOutEvent: No eligible investment/application users found for IPO ${ipoId}`,
        );
        return result;
      }

      // Auto allotment checks run ONLY for Pro users with saved PANs (or all saved-PAN users during
      // Launch Early Access if LAUNCH_PRO_ENABLED=true). Skip redundant "Allotment Out" alerts for
      // auto-checked users while still notifying Free/Non-Pro users.
      const launchProActive = process.env.LAUNCH_PRO_ENABLED === 'true';
      if (
        excludeAutoCheckedPro &&
        (launchProActive ||
          typeof (this.prisma as { userEntitlement?: { findMany?: unknown } }).userEntitlement?.findMany === 'function')
      ) {
        try {
          let proUserIds: string[] = [];
          if (launchProActive) {
            proUserIds = Array.from(eligibleUserIds);
          } else {
            const proEntitlements = await this.prisma.userEntitlement.findMany({
              where: {
                tier: 'PRO',
                revokedAt: null,
                userId: { in: Array.from(eligibleUserIds) },
              },
              select: { userId: true },
            });
            proUserIds = proEntitlements
              .map((e) => e.userId)
              .filter((uid): uid is string => Boolean(uid));
          }

          if (proUserIds.length > 0) {
            const proSavedPanUsers = await this.prisma.userSavedPan.findMany({
              where: { userId: { in: proUserIds } },
              select: { userId: true },
              distinct: ['userId'],
            });
            for (const sp of proSavedPanUsers) {
              if (sp.userId) {
                eligibleUserIds.delete(sp.userId);
              }
            }
          }
        } catch (entitlementErr: unknown) {
          this.logger.debug(
            `processAllotmentOutEvent: Skipped Pro exclusion lookup (${(entitlementErr as Error)?.message || entitlementErr})`,
          );
        }
      }

      if (eligibleUserIds.size === 0) {
        return result;
      }

      // Suppress duplicate "IPO Allotment Out" if user already received either an
      // Allotment Out alert or an Allotment Result alert for this IPO.
      if (typeof (this.prisma.notification as { findMany?: unknown })?.findMany === 'function') {
        const outKey = buildIpoAllotmentOutDeduplicationKey(ipo.id);
        const resKey = buildAllotmentResultDeduplicationKey(ipo.id);
        const existingUserNotifs = await this.prisma.notification.findMany({
          where: {
            userId: { in: Array.from(eligibleUserIds) },
            deduplicationKey: { in: [outKey, resKey] },
          },
          select: { userId: true },
        });
        for (const n of existingUserNotifs || []) {
          if (n?.userId && eligibleUserIds.has(n.userId)) {
            eligibleUserIds.delete(n.userId);
            result.evaluatedCount++;
            result.suppressedCount++;
          }
        }
      }

      if (eligibleUserIds.size === 0) {
        return result;
      }

      const ipoContext: IpoNotificationContext = {
        id: ipo.id,
        companyName: ipo.company.displayName || ipo.company.legalName,
        symbol: ipo.symbol,
        status: ipo.status,
        lotSize: ipo.lotSize,
        priceBandHigh: ipo.priceBandHigh ? Number(ipo.priceBandHigh) : null,
      };

      const dispatch = await this.prepareDispatch(
        NotificationTemplateKey.IPO_ALLOTMENT_OUT,
      );
      if (dispatch.suppressed) {
        return result;
      }

      for (const userId of eligibleUserIds) {
        result.evaluatedCount++;
        const input = dispatch.apply(
          this.generator.generateAllotmentOutNotification(userId, ipoContext),
          this.buildCommonTemplateVars(ipoContext),
        );

        const created = await this.repository.createNotification(input);
        if (created) {
          result.createdCount++;
          this.logger.log(
            `Generated Allotment Out notification for user ${userId} (IPO ${ipo.id})`,
          );
        } else {
          result.suppressedCount++;
        }
      }
    } catch (err: unknown) {
      this.logger.error(
        `Allotment out notification orchestration failure for IPO ${ipoId}: ${(err as Error).message}`,
        (err as Error).stack,
      );
    }

    return result;
  }

  /**
   * Notifies active users when a new upcoming IPO is published.
   */
  async processIpoNewAnnouncementEvent(
    ipoId: string,
    openDateIso?: string,
  ): Promise<OrchestrationResult> {
    const result: OrchestrationResult = {
      evaluatedCount: 0,
      createdCount: 0,
      suppressedCount: 0,
    };

    try {
      const ipo = await this.prisma.ipo.findUnique({
        where: { id: ipoId },
        include: { company: true },
      });
      if (!ipo) return result;
      if ((ipo as { publicationStatus?: string }).publicationStatus && ipo.publicationStatus !== 'PUBLISHED') {
        return result;
      }

      const targetUsers = await this.resolveTargetUserIds();
      if (targetUsers.length === 0) return result;

      const ipoContext: IpoNotificationContext = {
        id: ipo.id,
        companyName: ipo.company?.displayName || ipo.company?.legalName || ipo.symbol || 'IPO',
        symbol: ipo.symbol,
        status: ipo.status,
      };

      const dispatch = await this.prepareDispatch(
        NotificationTemplateKey.NEW_IPO_PUBLISHED,
      );
      if (dispatch.suppressed) {
        return result;
      }

      for (const userId of targetUsers) {
        result.evaluatedCount++;
        const input = dispatch.apply(
          this.generator.generateNewIpoPublishedNotification(
            userId,
            ipoContext,
            openDateIso,
          ),
          {
            ...this.buildCommonTemplateVars(ipoContext),
            openDate: openDateIso ?? '',
            openDateText: openDateIso ? ` and opens on ${openDateIso}` : '',
          },
        );
        const created = await this.repository.createNotification(input);
        if (created) result.createdCount++;
        else result.suppressedCount++;
      }
    } catch (err: unknown) {
      this.logger.error(
        `New IPO notification orchestration failure (${ipoId}): ${(err as Error).message}`,
        (err as Error).stack,
      );
    }

    return result;
  }

  /**
   * Notifies active users on the IPO's closing day ("Last Day to Apply").
   */
  async processIpoClosingTodayEvent(
    ipoId: string,
    closeDateIso: string,
  ): Promise<OrchestrationResult> {
    const result: OrchestrationResult = {
      evaluatedCount: 0,
      createdCount: 0,
      suppressedCount: 0,
    };

    try {
      const ipo = await this.prisma.ipo.findUnique({
        where: { id: ipoId },
        include: { company: true },
      });
      if (!ipo) return result;
      if ((ipo as { publicationStatus?: string }).publicationStatus && ipo.publicationStatus !== 'PUBLISHED') {
        return result;
      }

      const targetUsers = await this.resolveTargetUserIds();
      if (targetUsers.length === 0) return result;

      const ipoContext: IpoNotificationContext = {
        id: ipo.id,
        companyName: ipo.company?.displayName || ipo.company?.legalName || ipo.symbol || 'IPO',
        symbol: ipo.symbol,
        status: ipo.status,
      };

      const dispatch = await this.prepareDispatch(
        NotificationTemplateKey.IPO_CLOSING_TODAY,
      );
      if (dispatch.suppressed) {
        return result;
      }

      for (const userId of targetUsers) {
        result.evaluatedCount++;
        const input = dispatch.apply(
          this.generator.generateClosingTodayNotification(
            userId,
            ipoContext,
            closeDateIso,
          ),
          {
            ...this.buildCommonTemplateVars(ipoContext),
            eventDate: closeDateIso,
          },
        );
        const created = await this.repository.createNotification(input);
        if (created) result.createdCount++;
        else result.suppressedCount++;
      }
    } catch (err: unknown) {
      this.logger.error(
        `Closing Today notification orchestration failure (${ipoId}): ${(err as Error).message}`,
        (err as Error).stack,
      );
    }

    return result;
  }

  /**
   * Notifies active users on the IPO's expected allotment date when allotment is still awaited.
   */
  async processIpoAllotmentExpectedTodayEvent(
    ipoId: string,
    allotmentDateIso: string,
  ): Promise<OrchestrationResult> {
    const result: OrchestrationResult = {
      evaluatedCount: 0,
      createdCount: 0,
      suppressedCount: 0,
    };

    try {
      const ipo = await this.prisma.ipo.findUnique({
        where: { id: ipoId },
        include: { company: true },
      });
      if (!ipo) return result;
      if (
        (ipo as { publicationStatus?: string }).publicationStatus &&
        ipo.publicationStatus !== 'PUBLISHED'
      ) {
        return result;
      }
      if (
        ipo.allotmentResultAvailableAt ||
        ipo.status === 'ALLOTMENT_COMPLETED' ||
        ipo.status === 'LISTED'
      ) {
        return result;
      }

      const targetUsers = await this.resolveTargetUserIds();
      if (targetUsers.length === 0) return result;

      const ipoContext: IpoNotificationContext = {
        id: ipo.id,
        companyName:
          ipo.company?.displayName || ipo.company?.legalName || ipo.symbol || 'IPO',
        symbol: ipo.symbol,
        status: ipo.status,
      };

      const dispatch = await this.prepareDispatch(
        NotificationTemplateKey.IPO_ALLOTMENT_EXPECTED,
      );
      if (dispatch.suppressed) {
        return result;
      }

      for (const userId of targetUsers) {
        result.evaluatedCount++;
        const input = dispatch.apply(
          this.generator.generateAllotmentExpectedTodayNotification(
            userId,
            ipoContext,
            allotmentDateIso,
          ),
          {
            ...this.buildCommonTemplateVars(ipoContext),
            eventDate: allotmentDateIso,
          },
        );
        const created = await this.repository.createNotification(input);
        if (created) result.createdCount++;
        else result.suppressedCount++;
      }
    } catch (err: unknown) {
      this.logger.error(
        `Allotment Expected Today notification orchestration failure (${ipoId}): ${(err as Error).message}`,
        (err as Error).stack,
      );
    }

    return result;
  }

  /**
   * Notifies active users on the IPO's listing day ("Lists Today").
   */
  async processIpoListingTodayEvent(
    ipoId: string,
    listingDateIso: string,
  ): Promise<OrchestrationResult> {
    const result: OrchestrationResult = {
      evaluatedCount: 0,
      createdCount: 0,
      suppressedCount: 0,
    };

    try {
      const ipo = await this.prisma.ipo.findUnique({
        where: { id: ipoId },
        include: { company: true },
      });
      if (!ipo) return result;
      if (
        (ipo as { publicationStatus?: string }).publicationStatus &&
        ipo.publicationStatus !== 'PUBLISHED'
      ) {
        return result;
      }

      const targetUsers = await this.resolveTargetUserIds();
      if (targetUsers.length === 0) return result;

      const ipoContext: IpoNotificationContext = {
        id: ipo.id,
        companyName:
          ipo.company?.displayName || ipo.company?.legalName || ipo.symbol || 'IPO',
        symbol: ipo.symbol,
        status: ipo.status,
      };

      const dispatch = await this.prepareDispatch(
        NotificationTemplateKey.IPO_LISTING_TODAY,
      );
      if (dispatch.suppressed) {
        return result;
      }

      for (const userId of targetUsers) {
        result.evaluatedCount++;
        const input = dispatch.apply(
          this.generator.generateListingTodayNotification(
            userId,
            ipoContext,
            listingDateIso,
          ),
          {
            ...this.buildCommonTemplateVars(ipoContext),
            eventDate: listingDateIso,
          },
        );
        const created = await this.repository.createNotification(input);
        if (created) result.createdCount++;
        else result.suppressedCount++;
      }
    } catch (err: unknown) {
      this.logger.error(
        `Listing Today notification orchestration failure (${ipoId}): ${(err as Error).message}`,
        (err as Error).stack,
      );
    }

    return result;
  }

  /**
   * Notifies active users once listing price data is available with price and listing % gain/discount.
   */
  async processIpoListedPriceEvent(
    ipoId: string,
    listingPrice: number,
    listingGainPct?: number | null,
  ): Promise<OrchestrationResult> {
    const result: OrchestrationResult = {
      evaluatedCount: 0,
      createdCount: 0,
      suppressedCount: 0,
    };

    if (!Number.isFinite(listingPrice) || listingPrice <= 0) {
      return result;
    }

    try {
      const ipo = await this.prisma.ipo.findUnique({
        where: { id: ipoId },
        include: { company: true },
      });
      if (!ipo) return result;
      if (
        (ipo as { publicationStatus?: string }).publicationStatus &&
        ipo.publicationStatus !== 'PUBLISHED'
      ) {
        return result;
      }

      const targetUsers = await this.resolveTargetUserIds();
      if (targetUsers.length === 0) return result;

      const ipoContext: IpoNotificationContext = {
        id: ipo.id,
        companyName:
          ipo.company?.displayName || ipo.company?.legalName || ipo.symbol || 'IPO',
        symbol: ipo.symbol,
        status: ipo.status,
      };

      const dispatch = await this.prepareDispatch(
        NotificationTemplateKey.IPO_LISTED_PRICE,
      );
      if (dispatch.suppressed) {
        return result;
      }
      const formattedPrice = Number(listingPrice.toFixed(2)).toString();
      let normalizedPctStr = '';
      let gainSummary = '';
      if (
        listingGainPct !== undefined &&
        listingGainPct !== null &&
        Number.isFinite(listingGainPct)
      ) {
        const normalizedPct = Number(listingGainPct.toFixed(2));
        const sign = normalizedPct > 0 ? '+' : '';
        const pctStr = `${sign}${normalizedPct}%`;
        normalizedPctStr = pctStr;
        const outcomeLabel =
          normalizedPct > 0
            ? 'listing gain'
            : normalizedPct < 0
              ? 'listing discount'
              : 'flat vs issue price';
        gainSummary = ` (${pctStr}, ${outcomeLabel})`;
      }

      for (const userId of targetUsers) {
        result.evaluatedCount++;
        const input = dispatch.apply(
          this.generator.generateListedPriceNotification(
            userId,
            ipoContext,
            listingPrice,
            listingGainPct ?? null,
          ),
          {
            ...this.buildCommonTemplateVars(ipoContext),
            listingPrice: formattedPrice,
            listingGainPct: normalizedPctStr,
            gainSummary,
          },
        );
        const created = await this.repository.createNotification(input);
        if (created) result.createdCount++;
        else result.suppressedCount++;
      }
    } catch (err: unknown) {
      this.logger.error(
        `Listed Price notification orchestration failure (${ipoId}): ${(err as Error).message}`,
        (err as Error).stack,
      );
    }

    return result;
  }

  /**
   * Resolves target user IDs for system-wide events (lifecycle, change, quality warnings).
   */
  private async resolveTargetUserIds(options?: {
    userId?: string;
    targetUserIds?: string[];
  }): Promise<string[]> {
    if (options?.userId && options.userId.trim() !== '') {
      return [options.userId.trim()];
    }

    if (options?.targetUserIds && options.targetUserIds.length > 0) {
      return options.targetUserIds.map((u) => u.trim()).filter((u) => u !== '');
    }

    // Query active system users from active PushTokens, UserSavedPan, and AllotmentCheckJob
    const pushTokenDelegate = (
      this.prisma as unknown as {
        userPushToken?: {
          findMany?: (args: unknown) => Promise<Array<{ userId?: string | null }>>;
        };
      }
    ).userPushToken;

    const [pushTokenUsers, savedPanUsers, jobUsers] = await Promise.all([
      typeof pushTokenDelegate?.findMany === 'function'
        ? pushTokenDelegate
            .findMany({
              where: { isActive: true },
              select: { userId: true },
              distinct: ['userId'],
            })
            .catch(() => [])
        : Promise.resolve([]),
      this.prisma.userSavedPan.findMany({
        select: { userId: true },
        distinct: ['userId'],
      }),
      this.prisma.allotmentCheckJob.findMany({
        where: { userId: { not: null } },
        select: { userId: true },
        distinct: ['userId'],
      }),
    ]);

    const userSet = new Set<string>();
    for (const t of pushTokenUsers) {
      if (t.userId) userSet.add(t.userId);
    }
    for (const u of savedPanUsers) {
      if (u.userId) userSet.add(u.userId);
    }
    for (const j of jobUsers) {
      if (j.userId) userSet.add(j.userId);
    }

    return Array.from(userSet);
  }
}
