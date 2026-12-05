import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  IpoStatus,
  LifecycleEventType,
  ParticipantRole,
  Prisma,
  PublicationStatus,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../redis/redis.service';
import {
  inspectStoredRegistrarMetadata,
  normalizeKnownRegistrarCode,
  persistRegistrarCode,
  reconcileStoredRegistrarMetadata,
  RegistrarMetadataIpoRecord,
  RegistrarResolver,
  StoredRegistrarMetadata,
} from '../allotment/registrar.resolver';
import { RegistrarAdapterRegistry } from '../allotment/adapters/registrar-adapter.registry';
import { NotificationOrchestratorService } from '../notifications/notification-orchestrator.service';
import { IpoGuruService } from '../ipo-guru/ipo-guru.service';
import { AllotmentJobService } from '../allotment/allotment-job.service';
import {
  AutoAllotmentDispatcherService,
  executeAllotmentOutAndAutoChecksDispatch,
  executeTriggerAutomaticUserAllotmentChecks,
} from '../allotment/auto-allotment-dispatcher.service';
import {
  AllotmentIdentifierType,
  AllotmentStatus,
  CheckAllotmentRequest,
  NormalizedAllotmentResult,
  sanitizeRegistrarIpoCode,
} from '../allotment/allotment.types';
import { IpoSyncVersionService } from './ipo-sync-version.service';

import {
  addDaysToDateStr,
  createISTDateTime,
  getNowInIST,
  IPO_STATUS_ORDER,
  PROTECTED_TIMELINE_STATUSES,
  recordStatusChangeAudit,
} from './ipo-lifecycle.policy';

export {
  addDaysToDateStr,
  createISTDateTime,
  getNowInIST,
  IPO_STATUS_ORDER,
  PROTECTED_TIMELINE_STATUSES,
};

export interface TimelineSchedulerConfig {
  enabled: boolean;
  intervalMs: number;
}

export const BACKFILL_MAX_AGE_DAYS = 14;
export const BACKFILL_MAX_ATTEMPTS = 5;
export const BACKFILL_BASE_COOLDOWN_MS = 5 * 60 * 1000;
export const BACKFILL_MAX_COOLDOWN_MS = 6 * 60 * 60 * 1000;
export const TIMELINE_SCHEDULER_LOCK_KEY = 'lock:scheduler:ipo-timeline';
export const WAVE1_PRIORITY = 2;
export const WAVE2_PRIORITY = 10;

export interface AllotmentBackfillRetryEntry {
  attempts: number;
  lastAttemptAt: number;
  nextEligibleAt: number;
}

export interface AllotmentAvailabilityCheckOptions {
  skipForceRefresh?: boolean;
}

export const CANARY_DUMMY_PAN = 'ABCDE1234F';

export type AllotmentCheckReason =
  | 'confirmed'
  | 'not_in_dropdown'
  | 'registrar_unmapped'
  | 'probe_timeout'
  | 'conflicting_metadata'
  | 'disabled_by_config'
  | 'probe_error'
  | 'already_out'
  | 'dropdown_present_allotment_not_live';

export interface AllotmentAvailabilityDetail {
  confirmed: boolean;
  reason: AllotmentCheckReason;
  adapterCode?: string;
  discoveredCode?: string;
  details?: string;
}

@Injectable()
export class IpoTimelineSchedulerService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(IpoTimelineSchedulerService.name);
  private timer: NodeJS.Timeout | null = null;
  private isProcessing = false;

  // In-memory throttling maps for 5-min allotment polling, bounded backfill retries, listing price checks, and reason tracking
  private readonly lastAllotmentPollingAt = new Map<string, number>();
  private readonly lastListingPriceCheckAt = new Map<string, number>();
  private readonly lastAllotmentCheckReason = new Map<string, string>();
  private readonly dispatchedNewIpoNotifs = new Set<string>();
  private readonly dispatchedOpenNotifs = new Map<string, string>();
  private readonly dispatchedClosingTodayNotifs = new Map<string, string>();
  private readonly dispatchedClosedNotifs = new Map<string, string>();
  private readonly dispatchedAllotmentExpectedNotifs = new Map<string, string>();
  private readonly dispatchedListingTodayNotifs = new Map<string, string>();
  private readonly dispatchedListedPriceNotifs = new Set<string>();
  private readonly backfillRetryState = new Map<
    string,
    AllotmentBackfillRetryEntry
  >();
  private backfillStateLoaded = false;
  private readonly backfillStateStoragePath: string;
  private readonly ownsTempBackfillStateFile: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly resolver: RegistrarResolver,
    @Optional()
    private readonly notificationOrchestrator?: NotificationOrchestratorService,
    @Optional()
    private readonly ipoGuruService?: IpoGuruService,
    @Optional()
    private readonly allotmentJobService?: AllotmentJobService,
    @Optional()
    private readonly registry?: RegistrarAdapterRegistry,
    @Optional()
    private readonly redisService?: RedisService,
    @Optional()
    private readonly autoAllotmentDispatcher?: AutoAllotmentDispatcherService,
    @Optional()
    private readonly ipoSyncVersion?: IpoSyncVersionService,
  ) {
    const explicitStatePath = process.env.ALLOTMENT_BACKFILL_STATE_PATH?.trim();
    const isTestEnv = process.env.NODE_ENV === 'test';
    if (explicitStatePath) {
      this.backfillStateStoragePath = explicitStatePath;
      this.ownsTempBackfillStateFile = false;
    } else if (isTestEnv) {
      this.backfillStateStoragePath = path.join(
        os.tmpdir(),
        'ipovault-test-registries',
        `timeline-backfill-${crypto.randomUUID()}.json`,
      );
      this.ownsTempBackfillStateFile = true;
    } else {
      const storageDir =
        process.env.REGISTRAR_REGISTRY_DIR ||
        path.join(process.cwd(), 'data', 'registries');
      this.backfillStateStoragePath = path.join(
        storageDir,
        'allotment-backfill-retry-state.json',
      );
      this.ownsTempBackfillStateFile = false;
    }
  }

  public getConfig(): TimelineSchedulerConfig {
    const enabled =
      process.env.IPO_TIMELINE_SCHEDULER_ENABLED !== 'false';
    const rawInterval = Number(
      process.env.IPO_TIMELINE_SCHEDULER_INTERVAL_MS || 60000,
    );
    const intervalMs =
      Number.isFinite(rawInterval) && rawInterval >= 1000 ? rawInterval : 60000;
    return { enabled, intervalMs };
  }

  onModuleInit(): void {
    if (this.timer !== null) {
      this.logger.warn(
        'Timeline scheduler initialization skipped: interval already registered',
      );
      return;
    }

    const config = this.getConfig();
    if (!config.enabled) {
      this.logger.log(
        'IPO Timeline scheduler is disabled by configuration (IPO_TIMELINE_SCHEDULER_ENABLED=false)',
      );
      return;
    }

    this.logger.log(
      `Starting IPO Timeline scheduler (interval: ${config.intervalMs}ms)...`,
    );

    this.timer = setInterval(() => {
      this.tick().catch((err: unknown) => {
        this.logger.error(
          `Unhandled error during timeline scheduler tick: ${(err as Error)?.message || err}`,
          (err as Error)?.stack,
        );
      });
    }, config.intervalMs);
  }

  onModuleDestroy(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
      this.logger.log('IPO Timeline scheduler stopped (timer handle cleared)');
    }
    if (this.ownsTempBackfillStateFile) {
      try {
        if (fs.existsSync(this.backfillStateStoragePath)) {
          fs.unlinkSync(this.backfillStateStoragePath);
        }
      } catch {
        // Non-fatal test cleanup
      }
    }
  }

  /**
   * Safe entrypoint for executing a single timeline synchronization cycle.
   */
  async tick(): Promise<void> {
    if (this.isProcessing) {
      this.logger.debug(
        'Timeline scheduler tick skipped: previous iteration still active',
      );
      return;
    }

    const lockTtlMs = Math.max(this.getConfig().intervalMs - 1000, 55_000);
    const lockToken = this.redisService
      ? await this.redisService.acquireLock(TIMELINE_SCHEDULER_LOCK_KEY, lockTtlMs)
      : 'local-no-redis';

    if (!lockToken) {
      this.logger.debug(
        'Timeline scheduler tick skipped: distributed lock held by another replica',
      );
      return;
    }

    this.isProcessing = true;
    const extendLockFn = (
      this.redisService as {
        extendLock?: (key: string, token: string, ttlMs: number) => Promise<boolean>;
      } | undefined
    )?.extendLock;
    const lockRenewTimer =
      this.redisService && typeof extendLockFn === 'function'
        ? setInterval(() => {
            extendLockFn
              .call(this.redisService, TIMELINE_SCHEDULER_LOCK_KEY, lockToken, lockTtlMs)
              .catch(() => false);
          }, Math.max(Math.floor(lockTtlMs / 2), 10_000))
        : null;
    if (lockRenewTimer && typeof lockRenewTimer.unref === 'function') {
      lockRenewTimer.unref();
    }

    try {
      await this.processTimelineTransitions();
    } catch (err: unknown) {
      this.logger.error(
        `Timeline scheduler tick failure (contained): ${(err as Error).message}`,
        (err as Error).stack,
      );
    } finally {
      if (lockRenewTimer) {
        clearInterval(lockRenewTimer);
      }
      this.isProcessing = false;
      if (this.redisService && lockToken) {
        await this.redisService.releaseLock(TIMELINE_SCHEDULER_LOCK_KEY, lockToken);
      }
    }
  }

  /**
   * Main evaluation loop for checking date thresholds and registrar allotment signals in IST.
   */
  public async processTimelineTransitions(
    now: Date = new Date(),
  ): Promise<{
    openedCount: number;
    closingTodayCount: number;
    closedCount: number;
    allotmentAwaitedCount: number;
    allotmentConfirmedCount: number;
    listedCount: number;
    listingPriceCount: number;
  }> {
    const summary = {
      openedCount: 0,
      closingTodayCount: 0,
      closedCount: 0,
      allotmentAwaitedCount: 0,
      allotmentConfirmedCount: 0,
      listedCount: 0,
      listingPriceCount: 0,
    };
    const todayStr = getNowInIST(now).dateStr;
    let liveUnmappedProbeExecutedInTick = false;
    const refreshedRegistrarsInTick = new Set<string>();

    const ipos = await this.prisma.ipo.findMany({
      where: {
        publicationStatus: PublicationStatus.PUBLISHED,
        status: {
          notIn: [
            IpoStatus.WITHDRAWN,
            IpoStatus.CANCELLED,
            IpoStatus.DRAFT,
          ],
        },
      },
      include: {
        company: true,
        lifecycleEvents: true,
        allotmentConfig: true,
        sourceIdentities: {
          include: {
            source: true,
          },
        },
        participants: {
          where: {
            role: ParticipantRole.REGISTRAR,
          },
        },
      },
    });

    if (ipos.length === 0) {
      return summary;
    }

    let extraMutationDetected = false;
    const latestManualOverrideByIpo = new Map<
      string,
      { newValue: string | null; detectedAt: Date }
    >();
    if (typeof this.prisma.ipoChangeEvent?.findMany === 'function') {
      try {
        const recentOverrides = await this.prisma.ipoChangeEvent.findMany({
          where: {
            ipoId: { in: ipos.map((i) => i.id) },
            changeType: 'STATUS_CHANGED',
            sourceReference: {
              in: ['admin:update-ipo', 'admin:bulk-update-status'],
            },
            detectedAt: {
              gte: new Date(now.getTime() - 24 * 60 * 60 * 1000),
            },
          },
          orderBy: { detectedAt: 'desc' },
          select: { ipoId: true, newValue: true, detectedAt: true },
        });
        for (const evt of recentOverrides || []) {
          if (!latestManualOverrideByIpo.has(evt.ipoId)) {
            latestManualOverrideByIpo.set(evt.ipoId, {
              newValue: evt.newValue,
              detectedAt: evt.detectedAt,
            });
          }
        }
      } catch {
        // Guard against lightweight mock prisma without ipoChangeEvent support
      }
    }

    for (const ipo of ipos) {
      if (PROTECTED_TIMELINE_STATUSES.has(ipo.status)) {
        continue;
      }

      let currentStatus = ipo.status;
      const manualOverride = latestManualOverrideByIpo.get(ipo.id);
      const latestLifecycleUpdatedMs = (ipo.lifecycleEvents || []).reduce(
        (max, evt) => {
          const updatedAt = (evt as { updatedAt?: Date | string }).updatedAt;
          const t = updatedAt ? new Date(updatedAt).getTime() : 0;
          return Number.isFinite(t) && t > max ? t : max;
        },
        0,
      );
      const hasActiveManualStatusOverride = Boolean(
        manualOverride &&
          manualOverride.newValue === currentStatus &&
          manualOverride.detectedAt.getTime() >= latestLifecycleUpdatedMs,
      );

      const eventsMap = new Map<LifecycleEventType, string>();
      for (const ev of ipo.lifecycleEvents ?? []) {
        eventsMap.set(ev.eventType, ev.eventDate.toISOString().slice(0, 10));
      }

      const openDateStr = eventsMap.get(LifecycleEventType.OPEN);
      const closeDateStr = eventsMap.get(LifecycleEventType.CLOSE);
      const allotmentDateStr =
        eventsMap.get(LifecycleEventType.BASIS_OF_ALLOTMENT) ||
        (ipo.allotmentConfig?.expectedAllotmentDate
          ? ipo.allotmentConfig.expectedAllotmentDate.toISOString().slice(0, 10)
          : undefined);
      const listingDateStr = eventsMap.get(LifecycleEventType.LISTING);

      // =========================================================================
      // 0. Newly Published Upcoming IPO -> Push Announcement (within 24h of creation)
      // =========================================================================
      if (
        currentStatus === IpoStatus.UPCOMING &&
        openDateStr &&
        openDateStr > todayStr &&
        !this.dispatchedNewIpoNotifs.has(ipo.id)
      ) {
        const createdAtMs = (ipo as { createdAt?: Date | string }).createdAt
          ? new Date((ipo as { createdAt: Date | string }).createdAt).getTime()
          : 0;
        if (createdAtMs > 0 && now.getTime() - createdAtMs <= 24 * 60 * 60 * 1000) {
          this.dispatchedNewIpoNotifs.add(ipo.id);
          this.notificationOrchestrator
            ?.processIpoNewAnnouncementEvent?.(ipo.id, openDateStr)
            ?.catch(() => {});
        }
      }

      // =========================================================================
      // 1. UPCOMING -> OPEN / LIVE_NOW (at opening date 12:00 AM / 00:00:00 IST)
      // Notification triggers during daytime hours (>= 09:00 AM IST on openDate)
      // =========================================================================
      if (
        !hasActiveManualStatusOverride &&
        currentStatus === IpoStatus.UPCOMING &&
        openDateStr
      ) {
        const openThreshold = createISTDateTime(openDateStr, 0, 0, 0);
        const closeDayStart = closeDateStr
          ? createISTDateTime(closeDateStr, 0, 0, 0)
          : null;

        if (now >= openThreshold && (!closeDayStart || now < closeDayStart)) {
          const updated = await this.prisma.ipo.updateMany({
            where: { id: ipo.id, status: IpoStatus.UPCOMING },
            data: { status: IpoStatus.OPEN },
          });
          if (updated.count > 0) {
            const prevStatus = currentStatus;
            currentStatus = IpoStatus.OPEN;
            summary.openedCount += updated.count;
            this.logger.log(
              `[Timeline] Transitioned IPO '${ipo.company.displayName}' (${ipo.id}) UPCOMING -> OPEN (LIVE_NOW)`,
            );
            await recordStatusChangeAudit(this.prisma, {
              ipoId: ipo.id,
              fromStatus: prevStatus,
              toStatus: IpoStatus.OPEN,
              sourceReference: 'scheduler:ipo-timeline:open-threshold',
              detectedAt: now,
            });
          }
        }
      }

      if (
        currentStatus === IpoStatus.OPEN &&
        openDateStr &&
        openDateStr === todayStr &&
        this.dispatchedOpenNotifs.get(ipo.id) !== openDateStr &&
        now >= createISTDateTime(openDateStr, 9, 0, 0)
      ) {
        this.dispatchedOpenNotifs.set(ipo.id, openDateStr);
        this.notificationOrchestrator
          ?.processLifecycleEvents?.({ ipoId: ipo.id, eventTypes: ['OPEN'] })
          ?.catch(() => {});
      }

      // =========================================================================
      // 2. OPEN / UPCOMING -> CLOSING_TODAY (from 00:00:00 to 17:00:00 IST on closing date)
      // Notification triggers during daytime hours (>= 09:00 AM IST on closeDate)
      // =========================================================================
      if (
        !hasActiveManualStatusOverride &&
        (currentStatus === IpoStatus.OPEN || currentStatus === IpoStatus.UPCOMING) &&
        closeDateStr
      ) {
        const closeDayStart = createISTDateTime(closeDateStr, 0, 0, 0);
        const closeThreshold = createISTDateTime(closeDateStr, 17, 0, 0);

        if (now >= closeDayStart && now < closeThreshold) {
          const updated = await this.prisma.ipo.updateMany({
            where: {
              id: ipo.id,
              status: { in: [IpoStatus.OPEN, IpoStatus.UPCOMING] },
            },
            data: { status: IpoStatus.CLOSING_TODAY },
          });
          if (updated.count > 0) {
            const prevStatus = currentStatus;
            currentStatus = IpoStatus.CLOSING_TODAY;
            summary.closingTodayCount += updated.count;
            this.logger.log(
              `[Timeline] Transitioned IPO '${ipo.company.displayName}' (${ipo.id}) -> CLOSING_TODAY`,
            );
            await recordStatusChangeAudit(this.prisma, {
              ipoId: ipo.id,
              fromStatus: prevStatus,
              toStatus: IpoStatus.CLOSING_TODAY,
              sourceReference: 'scheduler:ipo-timeline:closing-today',
              detectedAt: now,
            });
          }
        }
      }

      if (
        currentStatus === IpoStatus.CLOSING_TODAY &&
        closeDateStr &&
        closeDateStr === todayStr &&
        this.dispatchedClosingTodayNotifs.get(ipo.id) !== closeDateStr &&
        now >= createISTDateTime(closeDateStr, 9, 0, 0) &&
        now < createISTDateTime(closeDateStr, 17, 0, 0)
      ) {
        this.dispatchedClosingTodayNotifs.set(ipo.id, closeDateStr);
        this.notificationOrchestrator
          ?.processIpoClosingTodayEvent?.(ipo.id, closeDateStr)
          ?.catch(() => {});
      }

      // =========================================================================
      // 3. CLOSING_TODAY / OPEN / UPCOMING -> CLOSED (at closing date 5:00 PM / 17:00:00 IST)
      // =========================================================================
      if (
        !hasActiveManualStatusOverride &&
        (currentStatus === IpoStatus.OPEN ||
          currentStatus === IpoStatus.CLOSING_TODAY ||
          currentStatus === IpoStatus.UPCOMING) &&
        closeDateStr
      ) {
        const closeThreshold = createISTDateTime(closeDateStr, 17, 0, 0);
        if (now >= closeThreshold) {
          const updated = await this.prisma.ipo.updateMany({
            where: {
              id: ipo.id,
              status: {
                in: [
                  IpoStatus.OPEN,
                  IpoStatus.CLOSING_TODAY,
                  IpoStatus.UPCOMING,
                ],
              },
            },
            data: { status: IpoStatus.CLOSED },
          });
          if (updated.count > 0) {
            const prevStatus = currentStatus;
            currentStatus = IpoStatus.CLOSED;
            summary.closedCount += updated.count;
            this.logger.log(
              `[Timeline] Transitioned IPO '${ipo.company.displayName}' (${ipo.id}) -> CLOSED`,
            );
            await recordStatusChangeAudit(this.prisma, {
              ipoId: ipo.id,
              fromStatus: prevStatus,
              toStatus: IpoStatus.CLOSED,
              sourceReference: 'scheduler:ipo-timeline:close-threshold',
              detectedAt: now,
            });
            if (this.dispatchedClosedNotifs.get(ipo.id) !== closeDateStr) {
              this.dispatchedClosedNotifs.set(ipo.id, closeDateStr);
              this.notificationOrchestrator
                ?.processLifecycleEvents?.({ ipoId: ipo.id, eventTypes: ['CLOSE'] })
                ?.catch(() => {});
            }
          }
        }
      }

      // =========================================================================
      // 4. CLOSED -> ALLOTMENT_PENDING / ALLOTMENT_AWAITED (at allotment date 12:00 AM / 00:00:00 IST)
      // Also advance OPEN / CLOSING_TODAY IPOs lacking a CLOSE date once BASIS_OF_ALLOTMENT arrives.
      // =========================================================================
      const canTransitionToAllotmentPending =
        !hasActiveManualStatusOverride &&
        (currentStatus === IpoStatus.CLOSED ||
          (!closeDateStr &&
            Boolean(allotmentDateStr) &&
            (currentStatus === IpoStatus.OPEN ||
              currentStatus === IpoStatus.CLOSING_TODAY)));

      if (canTransitionToAllotmentPending) {
        let awaitedThreshold: Date | null = null;
        if (allotmentDateStr) {
          awaitedThreshold = createISTDateTime(allotmentDateStr, 0, 0, 0);
        } else if (closeDateStr) {
          const [y, m, d] = closeDateStr.split('-').map(Number);
          const nextDayUtc = new Date(Date.UTC(y, m - 1, d + 1));
          const nextDayStr = nextDayUtc.toISOString().slice(0, 10);
          awaitedThreshold = createISTDateTime(nextDayStr, 0, 0, 0);
        }

        if (awaitedThreshold && now >= awaitedThreshold) {
          const prevStatus = currentStatus;
          const updated = await this.prisma.ipo.updateMany({
            where: {
              id: ipo.id,
              status:
                prevStatus === IpoStatus.CLOSED
                  ? IpoStatus.CLOSED
                  : { in: [IpoStatus.OPEN, IpoStatus.CLOSING_TODAY] },
            },
            data: { status: IpoStatus.ALLOTMENT_PENDING },
          });
          if (updated.count > 0) {
            currentStatus = IpoStatus.ALLOTMENT_PENDING;
            summary.allotmentAwaitedCount += updated.count;
            this.logger.log(
              `[Timeline] Transitioned IPO '${ipo.company.displayName}' (${ipo.id}) ${prevStatus} -> ALLOTMENT_PENDING (Allotment Awaited)`,
            );
            await recordStatusChangeAudit(this.prisma, {
              ipoId: ipo.id,
              fromStatus: prevStatus,
              toStatus: IpoStatus.ALLOTMENT_PENDING,
              sourceReference: 'scheduler:ipo-timeline:allotment-awaited',
              detectedAt: now,
            });
          }
        }
      }

      if (
        currentStatus === IpoStatus.ALLOTMENT_PENDING &&
        allotmentDateStr &&
        allotmentDateStr === todayStr &&
        !ipo.allotmentResultAvailableAt &&
        this.dispatchedAllotmentExpectedNotifs.get(ipo.id) !== allotmentDateStr &&
        now >= createISTDateTime(allotmentDateStr, 9, 0, 0)
      ) {
        this.dispatchedAllotmentExpectedNotifs.set(ipo.id, allotmentDateStr);
        this.notificationOrchestrator
          ?.processIpoAllotmentExpectedTodayEvent?.(ipo.id, allotmentDateStr)
          ?.catch(() => {});
      }

      // =========================================================================
      // 5. Allotment Polling (from closeDate 17:00 IST through allotmentDate + 1 day 23:59 IST, every 5 mins)
      // -> ALLOTMENT_COMPLETED / ALLOTMENT_OUT when found
      // =========================================================================
      if (
        currentStatus === IpoStatus.CLOSED ||
        currentStatus === IpoStatus.ALLOTMENT_PENDING
      ) {
        let pollingStartThreshold: Date | null = null;
        if (closeDateStr) {
          pollingStartThreshold = createISTDateTime(closeDateStr, 17, 0, 0);
        } else if (allotmentDateStr) {
          pollingStartThreshold = createISTDateTime(allotmentDateStr, 0, 0, 0);
        }

        let pollingEndThreshold: Date | null = null;
        if (allotmentDateStr) {
          const endDayStr = addDaysToDateStr(allotmentDateStr, 1);
          pollingEndThreshold = createISTDateTime(endDayStr, 23, 59, 59);
        } else if (listingDateStr) {
          pollingEndThreshold = createISTDateTime(listingDateStr, 23, 59, 59);
        } else if (closeDateStr) {
          const endDayStr = addDaysToDateStr(closeDateStr, 3);
          pollingEndThreshold = createISTDateTime(endDayStr, 23, 59, 59);
        }

        const windowAnchorStr =
          listingDateStr || allotmentDateStr || closeDateStr;
        const maxPollingCutoff = windowAnchorStr
          ? createISTDateTime(
              addDaysToDateStr(windowAnchorStr, BACKFILL_MAX_AGE_DAYS),
              23,
              59,
              59,
            )
          : null;
        const withinMaxPollingHorizon =
          !maxPollingCutoff || now <= maxPollingCutoff;

        if (
          pollingStartThreshold &&
          now >= pollingStartThreshold &&
          withinMaxPollingHorizon
        ) {
          // Check 5-minute per-IPO polling throttle (300,000 ms) within standard window,
          // or 60-minute throttle if past scheduled window or previously unmapped/conflicting/disabled
          const prevReason = this.lastAllotmentCheckReason.get(ipo.id);
          const isUnmappedOrBlocked =
            prevReason === 'registrar_unmapped' ||
            prevReason === 'conflicting_metadata' ||
            prevReason === 'disabled_by_config';
          const isPastWindow = pollingEndThreshold ? now > pollingEndThreshold : false;
          const throttleMs =
            isPastWindow || isUnmappedOrBlocked ? 3_600_000 : 300_000;
          const lastPoll = this.lastAllotmentPollingAt.get(ipo.id) ?? 0;
          const elapsed = now.getTime() - lastPoll;

          if (elapsed >= throttleMs || lastPoll === 0) {
            this.lastAllotmentPollingAt.set(ipo.id, now.getTime());

            const rawRegistrarHint =
              ipo.allotmentConfig?.registrar ||
              ipo.sourceIdentities?.find(
                (s) => s.source?.sourceType === 'REGISTRAR',
              )?.source?.code ||
              ipo.participants?.find(
                (p) => p.role === ParticipantRole.REGISTRAR,
              )?.name ||
              '';
            const knownRegistrarKey = rawRegistrarHint
              ? normalizeKnownRegistrarCode(rawRegistrarHint, this.registry) ||
                rawRegistrarHint.trim().toUpperCase()
              : '';
            const hasKnownRegistrar = Boolean(knownRegistrarKey);
            const skipForceRefresh = hasKnownRegistrar
              ? refreshedRegistrarsInTick.has(knownRegistrarKey)
              : liveUnmappedProbeExecutedInTick;
            if (hasKnownRegistrar) {
              refreshedRegistrarsInTick.add(knownRegistrarKey);
            } else if (!liveUnmappedProbeExecutedInTick) {
              liveUnmappedProbeExecutedInTick = true;
            }

            const checkDetail =
              await this.checkAllotmentAvailabilityDetailed(ipo, {
                ...(skipForceRefresh ? { skipForceRefresh: true } : {}),
              });
            if (checkDetail.adapterCode) {
              refreshedRegistrarsInTick.add(
                checkDetail.adapterCode.trim().toUpperCase(),
              );
            }
            this.lastAllotmentCheckReason.set(ipo.id, checkDetail.reason);

            if (checkDetail.confirmed) {
              const updatePayload: Prisma.IpoUpdateManyMutationInput = {
                status: IpoStatus.ALLOTMENT_COMPLETED,
              };

              // Preserve first detection timestamp; never overwrite if already present
              if (!ipo.allotmentResultAvailableAt) {
                updatePayload.allotmentResultAvailableAt = now;
              }

              const updated = await this.prisma.ipo.updateMany({
                where: {
                  id: ipo.id,
                  status: {
                    in: [IpoStatus.CLOSED, IpoStatus.ALLOTMENT_PENDING],
                  },
                },
                data: updatePayload,
              });

              if (updated.count > 0) {
                const prevStatus = currentStatus;
                currentStatus = IpoStatus.ALLOTMENT_COMPLETED;
                summary.allotmentConfirmedCount += updated.count;
                this.lastAllotmentPollingAt.delete(ipo.id); // Stop polling immediately

                this.logger.log(
                  `[Timeline Allotment Check] Confirmed allotment results live for IPO '${ipo.company.displayName}' (${ipo.id}) on registrar '${checkDetail.adapterCode || 'UNKNOWN'}' (code: '${checkDetail.discoveredCode}'). Transitioned to ALLOTMENT_COMPLETED (ALLOTMENT_OUT)`,
                );

                await recordStatusChangeAudit(this.prisma, {
                  ipoId: ipo.id,
                  fromStatus: prevStatus,
                  toStatus: IpoStatus.ALLOTMENT_COMPLETED,
                  sourceCode: checkDetail.adapterCode,
                  sourceReference: `scheduler:ipo-timeline:allotment-confirmed:${checkDetail.adapterCode || 'UNKNOWN'}`,
                  detectedAt: now,
                });

                // Coordinate Allotment Out (Free users) + Pro-only automatic allotment checks
                this.dispatchAllotmentOutAndAutoChecks(ipo.id);
              }
            } else if (checkDetail.reason === 'not_in_dropdown') {
              if (prevReason !== 'not_in_dropdown') {
                this.logger.log(
                  `[Timeline Allotment Check] Checked IPO '${ipo.company.displayName}' (${ipo.id}) on registrar '${checkDetail.adapterCode || 'UNKNOWN'}': not_in_dropdown`,
                );
              } else {
                this.logger.debug(
                  `[Timeline Allotment Check] Checked IPO '${ipo.company.displayName}' (${ipo.id}) on registrar '${checkDetail.adapterCode || 'UNKNOWN'}': not_in_dropdown`,
                );
              }
            } else if (
              checkDetail.reason === 'dropdown_present_allotment_not_live'
            ) {
              if (prevReason !== 'dropdown_present_allotment_not_live') {
                this.logger.log(
                  `[Timeline Allotment Check] Checked IPO '${ipo.company.displayName}' (${ipo.id}) on registrar '${checkDetail.adapterCode || 'UNKNOWN'}': dropdown_present_allotment_not_live (${checkDetail.details || 'Allotment under process'})`,
                );
              } else {
                this.logger.debug(
                  `[Timeline Allotment Check] Checked IPO '${ipo.company.displayName}' (${ipo.id}) on registrar '${checkDetail.adapterCode || 'UNKNOWN'}': dropdown_present_allotment_not_live (${checkDetail.details || 'Allotment under process'})`,
                );
              }
            } else {
              this.logger.warn(
                `[Timeline Allotment Check] Checked IPO '${ipo.company.displayName}' (${ipo.id}) on registrar '${checkDetail.adapterCode || 'UNMAPPED'}': ${checkDetail.reason}${checkDetail.details ? ` (${checkDetail.details})` : ''}`,
              );
            }
          }
        }
      }

      // =========================================================================
      // 6. ALLOTMENT_COMPLETED / LISTING_PENDING -> LISTED (at listing date 10:00 AM IST)
      // Notify "IPO Listing Today" on listing date during daytime hours (>= 09:00 AM IST)
      // =========================================================================
      if (
        (currentStatus === IpoStatus.ALLOTMENT_COMPLETED ||
          currentStatus === IpoStatus.LISTING_PENDING ||
          currentStatus === IpoStatus.LISTED) &&
        listingDateStr &&
        listingDateStr === todayStr &&
        !(ipo.listingPrice != null && Number(ipo.listingPrice) > 0) &&
        this.dispatchedListingTodayNotifs.get(ipo.id) !== listingDateStr &&
        now >= createISTDateTime(listingDateStr, 9, 0, 0)
      ) {
        this.dispatchedListingTodayNotifs.set(ipo.id, listingDateStr);
        this.notificationOrchestrator
          ?.processIpoListingTodayEvent?.(ipo.id, listingDateStr)
          ?.catch(() => {});
      }

      if (
        !hasActiveManualStatusOverride &&
        (currentStatus === IpoStatus.ALLOTMENT_COMPLETED ||
          currentStatus === IpoStatus.LISTING_PENDING) &&
        listingDateStr
      ) {
        const listingThreshold = createISTDateTime(listingDateStr, 10, 0, 0);
        if (now >= listingThreshold) {
          const updated = await this.prisma.ipo.updateMany({
            where: {
              id: ipo.id,
              status: {
                in: [IpoStatus.ALLOTMENT_COMPLETED, IpoStatus.LISTING_PENDING],
              },
            },
            data: { status: IpoStatus.LISTED },
          });
          if (updated.count > 0) {
            const prevStatus = currentStatus;
            currentStatus = IpoStatus.LISTED;
            summary.listedCount += updated.count;
            this.lastAllotmentPollingAt.delete(ipo.id);
            this.lastAllotmentCheckReason.delete(ipo.id);
            this.logger.log(
              `[Timeline] Transitioned IPO '${ipo.company.displayName}' (${ipo.id}) -> LISTED`,
            );
            await recordStatusChangeAudit(this.prisma, {
              ipoId: ipo.id,
              fromStatus: prevStatus,
              toStatus: IpoStatus.LISTED,
              sourceReference: 'scheduler:ipo-timeline:listing-threshold',
              detectedAt: now,
            });
          }
        }
      } else if (
        !hasActiveManualStatusOverride &&
        (currentStatus === IpoStatus.CLOSED ||
          currentStatus === IpoStatus.ALLOTMENT_PENDING) &&
        listingDateStr
      ) {
        const listingThreshold = createISTDateTime(listingDateStr, 10, 0, 0);
        if (now >= listingThreshold) {
          const updated = await this.prisma.ipo.updateMany({
            where: {
              id: ipo.id,
              status: {
                in: [IpoStatus.CLOSED, IpoStatus.ALLOTMENT_PENDING],
              },
            },
            data: { status: IpoStatus.LISTED },
          });
          if (updated.count > 0) {
            const prevStatus = currentStatus;
            currentStatus = IpoStatus.LISTED;
            summary.listedCount += updated.count;
            this.lastAllotmentPollingAt.delete(ipo.id);
            this.lastAllotmentCheckReason.delete(ipo.id);
            this.logger.log(
              `[Timeline] Fallback-transitioned IPO '${ipo.company.displayName}' (${ipo.id}) ${prevStatus} -> LISTED on listing threshold (allotment unconfirmed)`,
            );
            await recordStatusChangeAudit(this.prisma, {
              ipoId: ipo.id,
              fromStatus: prevStatus,
              toStatus: IpoStatus.LISTED,
              sourceReference: 'scheduler:ipo-timeline:listing-fallback',
              detectedAt: now,
            });
          }
        }
      }

      // =========================================================================
      // 7. Listing Price Detection, Persistence & Listed Price Notification
      // =========================================================================
      if (currentStatus === IpoStatus.LISTED && ipo.listingPrice == null) {
        const persisted = await this.checkAndPersistListingPrice(ipo, now);
        if (persisted) {
          summary.listingPriceCount++;
        }
      } else if (
        currentStatus === IpoStatus.LISTED &&
        ipo.listingPrice != null &&
        Number(ipo.listingPrice) > 0 &&
        listingDateStr &&
        listingDateStr >= addDaysToDateStr(todayStr, -2) &&
        listingDateStr <= todayStr &&
        !this.dispatchedListedPriceNotifs.has(ipo.id)
      ) {
        const lp = Number(ipo.listingPrice);
        const issuePrice = ipo.priceBandHigh
          ? Number(ipo.priceBandHigh)
          : ipo.priceBandLow
          ? Number(ipo.priceBandLow)
          : null;
        const computedGainPct =
          ipo.listingGainPct != null
            ? Number(ipo.listingGainPct)
            : issuePrice && issuePrice > 0
            ? Number((((lp - issuePrice) / issuePrice) * 100).toFixed(2))
            : null;
        this.dispatchedListedPriceNotifs.add(ipo.id);
        this.notificationOrchestrator
          ?.processIpoListedPriceEvent?.(ipo.id, lp, computedGainPct)
          ?.catch(() => {});
      }

      // =========================================================================
      // 8. Late Allotment Identity & Timestamp Backfill for Listed / Completed IPOs
      // =========================================================================
      if (
        (currentStatus === IpoStatus.ALLOTMENT_COMPLETED ||
          currentStatus === IpoStatus.LISTING_PENDING ||
          currentStatus === IpoStatus.LISTED) &&
        ipo.allotmentConfig?.enabled !== false &&
        Boolean(
          ipo.allotmentConfig?.registrar ||
            ipo.participants?.some(
              (p) => p.role === ParticipantRole.REGISTRAR,
            ) ||
            ipo.sourceIdentities?.some(
              (s) => s.source?.sourceType === 'REGISTRAR',
            ),
        ) &&
        (!ipo.allotmentResultAvailableAt ||
          !this.extractValidRegistrarCode(
            ipo.allotmentConfig?.registrarIpoCode,
          )) &&
        this.isWithinAllotmentBackfillWindow(
          ipo,
          currentStatus,
          listingDateStr,
          allotmentDateStr,
          closeDateStr,
          now,
        ) &&
        this.canAttemptBackfill(ipo.id, now.getTime())
      ) {
        try {
          const checkDetail =
            await this.checkAllotmentAvailabilityDetailed(ipo, {
              skipForceRefresh: true,
            });
          const prevReason = this.lastAllotmentCheckReason.get(ipo.id);
          this.lastAllotmentCheckReason.set(ipo.id, checkDetail.reason);

          if (checkDetail.confirmed) {
            this.clearBackfillRetryState(ipo.id, now.getTime());
            this.lastAllotmentPollingAt.delete(ipo.id); // Stop polling immediately
            this.lastAllotmentCheckReason.delete(ipo.id);

            if (!ipo.allotmentResultAvailableAt) {
              const backfilled = await this.prisma.ipo.updateMany({
                where: {
                  id: ipo.id,
                  allotmentResultAvailableAt: null,
                },
                data: { allotmentResultAvailableAt: now },
              });
              if (backfilled?.count > 0) {
                extraMutationDetected = true;
                this.logger.log(
                  `[Timeline Allotment Check] Backfilled allotmentResultAvailableAt for ${currentStatus} IPO '${ipo.company.displayName}' (${ipo.id}) on registrar '${checkDetail.adapterCode || 'UNKNOWN'}' (code: '${checkDetail.discoveredCode}')`,
                );
                void this.triggerAutomaticUserAllotmentChecks(ipo.id).catch(
                  () => {},
                );
              }
            }
          } else {
            this.recordBackfillFailure(ipo.id, now.getTime());

            if (checkDetail.reason === 'not_in_dropdown') {
              if (prevReason !== 'not_in_dropdown') {
                this.logger.log(
                  `[Timeline Allotment Check] Checked ${currentStatus} IPO '${ipo.company.displayName}' (${ipo.id}) on registrar '${checkDetail.adapterCode || 'UNKNOWN'}': not_in_dropdown`,
                );
              } else {
                this.logger.debug(
                  `[Timeline Allotment Check] Checked ${currentStatus} IPO '${ipo.company.displayName}' (${ipo.id}) on registrar '${checkDetail.adapterCode || 'UNKNOWN'}': not_in_dropdown`,
                );
              }
            } else if (
              checkDetail.reason === 'dropdown_present_allotment_not_live'
            ) {
              if (prevReason !== 'dropdown_present_allotment_not_live') {
                this.logger.log(
                  `[Timeline Allotment Check] Checked ${currentStatus} IPO '${ipo.company.displayName}' (${ipo.id}) on registrar '${checkDetail.adapterCode || 'UNKNOWN'}': dropdown_present_allotment_not_live (${checkDetail.details || 'Allotment under process'})`,
                );
              } else {
                this.logger.debug(
                  `[Timeline Allotment Check] Checked ${currentStatus} IPO '${ipo.company.displayName}' (${ipo.id}) on registrar '${checkDetail.adapterCode || 'UNKNOWN'}': dropdown_present_allotment_not_live (${checkDetail.details || 'Allotment under process'})`,
                );
              }
            } else {
              this.logger.warn(
                `[Timeline Allotment Check] Checked ${currentStatus} IPO '${ipo.company.displayName}' (${ipo.id}) on registrar '${checkDetail.adapterCode || 'UNMAPPED'}': ${checkDetail.reason}${checkDetail.details ? ` (${checkDetail.details})` : ''}`,
              );
            }
          }
        } catch (backfillErr: unknown) {
          this.recordBackfillFailure(ipo.id, now.getTime());
          this.logger.debug(
            `Late allotment backfill failed for IPO ${ipo.id}: ${(backfillErr as Error)?.message || backfillErr}`,
          );
        }
      }
    }

    this.pruneTrackingMaps(ipos, now);

    const hasSummaryMutation =
      extraMutationDetected ||
      summary.openedCount > 0 ||
      summary.closingTodayCount > 0 ||
      summary.closedCount > 0 ||
      summary.allotmentAwaitedCount > 0 ||
      summary.allotmentConfirmedCount > 0 ||
      summary.listedCount > 0 ||
      summary.listingPriceCount > 0;
    if (hasSummaryMutation) {
      this.ipoSyncVersion?.bumpVersion({
        reason: 'scheduler:timeline-transitions',
      });
    }

    return summary;
  }

  /**
   * Alias for checkAndPersistListingPrice: scopes checks to listed IPOs within 14 days of listing.
   */
  public async checkAndApplyListingPrice(
    ipo: Prisma.IpoGetPayload<{
      include: {
        company: true;
        lifecycleEvents: true;
        allotmentConfig: true;
      };
    }>,
    now: Date = new Date(),
  ): Promise<boolean> {
    return this.checkAndPersistListingPrice(ipo, now);
  }

  /**
   * Checks and persists listing price and calculates listing gain / profit metrics.
   * Never overwrites an existing valid listing price.
   */
  public async checkAndPersistListingPrice(
    ipo: Prisma.IpoGetPayload<{
      include: {
        company: true;
        lifecycleEvents: true;
        allotmentConfig: true;
      };
    }>,
    now: Date = new Date(),
  ): Promise<boolean> {
    try {
      // Throttle listing price checks to at most once per 60 seconds per IPO
      const lastCheck = this.lastListingPriceCheckAt.get(ipo.id) ?? 0;
      if (now.getTime() - lastCheck < 60_000 && lastCheck > 0) {
        return false;
      }
      this.lastListingPriceCheckAt.set(ipo.id, now.getTime());

      // If IPO already has a valid listing price stored, use it directly without querying external providers
      if (ipo.listingPrice && Number(ipo.listingPrice) > 0) {
        return false;
      }

      // Stop scanning historical listed IPOs indefinitely.
      // Only check IPOs whose listingDate is within the last 14 days (and still missing listingPrice).
      const listingEvent = ipo.lifecycleEvents?.find(
        (e) => e.eventType === LifecycleEventType.LISTING,
      );
      if (!listingEvent?.eventDate) {
        return false;
      }
      const listingDateTime = new Date(listingEvent.eventDate).getTime();
      const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
      const elapsedMs = now.getTime() - listingDateTime;
      // Allow window from listing day (with 1 day buffer for timezone offsets) up to 14 days post-listing
      if (elapsedMs < -86_400_000 || elapsedMs > fourteenDaysMs) {
        return false;
      }

      // If IPO Guru service is available, query/sync IPO data
      let detectedListingPrice: number | null = null;

      if (this.ipoGuruService) {
        try {
          const fetchResult = await this.ipoGuruService.fetchIpos('AUTO');
          const guruIpos = fetchResult?.ipos || [];
          const matched = guruIpos.find((g) => {
            const gName = (g.name || g.company_name || '').toLowerCase().trim();
            const compName = (ipo.company.displayName || '').toLowerCase().trim();
            const legalName = (ipo.company.legalName || '').toLowerCase().trim();
            return (
              (gName.length > 0 && (gName === compName || gName === legalName)) ||
              (ipo.symbol && g.symbol && g.symbol.toUpperCase() === ipo.symbol.toUpperCase())
            );
          });

          if (matched && matched.listing_price) {
            const parsed = parseFloat(String(matched.listing_price).replace(/[^0-9.]/g, ''));
            if (!isNaN(parsed) && parsed > 0) {
              detectedListingPrice = parsed;
            }
          }
        } catch (guruErr: unknown) {
          this.logger.debug(
            `Listing price lookup from IPO Guru for ${ipo.id} (contained): ${(guruErr as Error)?.message || guruErr}`,
          );
        }
      }

      if (detectedListingPrice !== null && detectedListingPrice > 0) {
        const issuePrice = ipo.priceBandHigh
          ? Number(ipo.priceBandHigh)
          : ipo.priceBandLow
          ? Number(ipo.priceBandLow)
          : null;

        let listingGainPct: Prisma.Decimal | null = null;
        let profitAmount: Prisma.Decimal | null = null;
        let profitPercentage: Prisma.Decimal | null = null;

        if (issuePrice && issuePrice > 0) {
          const gain = Number(
            (((detectedListingPrice - issuePrice) / issuePrice) * 100).toFixed(2),
          );
          listingGainPct = new Prisma.Decimal(gain);
          profitPercentage = listingGainPct;

          const lot = ipo.lotSize || 1;
          const profit = Number(
            ((detectedListingPrice - issuePrice) * lot).toFixed(2),
          );
          profitAmount = new Prisma.Decimal(profit);
        }

        await this.prisma.ipo.update({
          where: { id: ipo.id },
          data: {
            listingPrice: new Prisma.Decimal(detectedListingPrice),
            listingGainPct,
            profitAmount,
            profitPercentage,
          },
        });

        this.lastListingPriceCheckAt.delete(ipo.id);
        this.logger.log(
          `[Timeline] Persisted listing price ₹${detectedListingPrice} for IPO '${ipo.company.displayName}' (${ipo.id})`,
        );
        this.dispatchedListedPriceNotifs.add(ipo.id);
        this.notificationOrchestrator
          ?.processIpoListedPriceEvent?.(
            ipo.id,
            detectedListingPrice,
            listingGainPct !== null ? Number(listingGainPct) : null,
          )
          ?.catch(() => {});
        return true;
      }

      return false;
    } catch (err: unknown) {
      this.logger.debug(
        `Listing price detection failed for IPO ${ipo.id}: ${(err as Error)?.message || err}`,
      );
      return false;
    }
  }

  private parseDateOnlyUtcMs(dateStr?: string): number | null {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      return null;
    }
    const [year, month, day] = dateStr.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  }

  /**
   * Restricts late backfill to IPOs whose listing date is within the last 14 days
   * (or recent post-allotment IPOs without a listing date yet), preventing indefinite
   * polling of historical LISTED IPOs.
   */
  private isWithinAllotmentBackfillWindow(
    ipo: { createdAt?: Date | null },
    currentStatus: IpoStatus,
    listingDateStr: string | undefined,
    allotmentDateStr: string | undefined,
    closeDateStr: string | undefined,
    now: Date,
  ): boolean {
    const currentIstDayMs = this.parseDateOnlyUtcMs(getNowInIST(now).dateStr);
    const listingDayMs = this.parseDateOnlyUtcMs(listingDateStr);

    if (listingDayMs !== null && currentIstDayMs !== null) {
      return (
        (currentIstDayMs - listingDayMs) / 86_400_000 <= BACKFILL_MAX_AGE_DAYS
      );
    }

    const fallbackDayMs = this.parseDateOnlyUtcMs(
      allotmentDateStr || closeDateStr,
    );
    if (fallbackDayMs !== null && currentIstDayMs !== null) {
      return (
        (currentIstDayMs - fallbackDayMs) / 86_400_000 <= BACKFILL_MAX_AGE_DAYS
      );
    }

    if (ipo.createdAt instanceof Date) {
      return (
        now.getTime() - ipo.createdAt.getTime() <=
        BACKFILL_MAX_AGE_DAYS * 86_400_000
      );
    }

    // Never auto-poll LISTED IPOs that lack any recent date signal; preserve recent pre-listing stages.
    return currentStatus !== IpoStatus.LISTED;
  }

  private extractValidRegistrarCode(
    ...candidates: Array<string | null | undefined>
  ): string | null {
    for (const candidate of candidates) {
      const sanitized = sanitizeRegistrarIpoCode(candidate);
      if (sanitized) {
        return sanitized;
      }
    }
    return null;
  }

  private loadBackfillRetryState(): void {
    if (this.backfillStateLoaded) {
      return;
    }
    this.backfillStateLoaded = true;
    try {
      if (!fs.existsSync(this.backfillStateStoragePath)) {
        return;
      }
      const raw = JSON.parse(
        fs.readFileSync(this.backfillStateStoragePath, 'utf-8'),
      ) as { entries?: Record<string, AllotmentBackfillRetryEntry> };
      if (!raw?.entries || typeof raw.entries !== 'object') {
        return;
      }
      for (const [ipoId, entry] of Object.entries(raw.entries)) {
        if (
          entry &&
          typeof entry.attempts === 'number' &&
          Number.isFinite(entry.attempts) &&
          entry.attempts > 0 &&
          typeof entry.lastAttemptAt === 'number' &&
          Number.isFinite(entry.lastAttemptAt) &&
          typeof entry.nextEligibleAt === 'number' &&
          Number.isFinite(entry.nextEligibleAt)
        ) {
          this.backfillRetryState.set(ipoId, entry);
        }
      }
    } catch (err: unknown) {
      this.logger.debug(
        `Unable to load allotment backfill retry state from ${this.backfillStateStoragePath}: ${(err as Error)?.message || err}`,
      );
    }
  }

  private saveBackfillRetryState(nowMs: number): void {
    const retentionCutoffMs = nowMs - (BACKFILL_MAX_AGE_DAYS + 1) * 86_400_000;
    for (const [ipoId, entry] of this.backfillRetryState.entries()) {
      if (entry.lastAttemptAt < retentionCutoffMs) {
        this.backfillRetryState.delete(ipoId);
      }
    }

    try {
      const dir = path.dirname(this.backfillStateStoragePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const payload = {
        version: 1,
        updatedAt: new Date(nowMs).toISOString(),
        entries: Object.fromEntries(this.backfillRetryState.entries()),
      };
      const tmpPath = `${this.backfillStateStoragePath}.${process.pid}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(payload), 'utf-8');
      fs.renameSync(tmpPath, this.backfillStateStoragePath);
    } catch (err: unknown) {
      this.logger.debug(
        `Unable to persist allotment backfill retry state to ${this.backfillStateStoragePath}: ${(err as Error)?.message || err}`,
      );
    }
  }

  private canAttemptBackfill(ipoId: string, nowMs: number): boolean {
    this.loadBackfillRetryState();
    const entry = this.backfillRetryState.get(ipoId);
    if (!entry) {
      return true;
    }
    if (entry.attempts >= BACKFILL_MAX_ATTEMPTS) {
      return false;
    }
    return nowMs >= entry.nextEligibleAt;
  }

  private recordBackfillFailure(ipoId: string, nowMs: number): void {
    this.loadBackfillRetryState();
    const prev = this.backfillRetryState.get(ipoId);
    const attempts = (prev?.attempts ?? 0) + 1;
    const delayMs = Math.min(
      BACKFILL_MAX_COOLDOWN_MS,
      BACKFILL_BASE_COOLDOWN_MS * Math.pow(3, attempts - 1),
    );
    this.backfillRetryState.set(ipoId, {
      attempts,
      lastAttemptAt: nowMs,
      nextEligibleAt: nowMs + delayMs,
    });
    this.saveBackfillRetryState(nowMs);
    if (attempts >= BACKFILL_MAX_ATTEMPTS) {
      this.logger.debug(
        `[Timeline] Allotment backfill reached max attempts (${BACKFILL_MAX_ATTEMPTS}) for IPO ${ipoId}; automatic polling paused`,
      );
    }
  }

  private clearBackfillRetryState(ipoId: string, nowMs: number): void {
    this.loadBackfillRetryState();
    if (this.backfillRetryState.delete(ipoId)) {
      this.saveBackfillRetryState(nowMs);
    }
  }

  public pruneTrackingMaps(
    ipos: Array<{
      id: string;
      status: IpoStatus;
      lifecycleEvents?: Array<{
        eventType: LifecycleEventType;
        eventDate: Date;
      }> | null;
    }>,
    now: Date = new Date(),
  ): void {
    const ipoMap = new Map(ipos.map((ipo) => [ipo.id, ipo]));
    const maxAgeMs = BACKFILL_MAX_AGE_DAYS * 86_400_000;
    const nowMs = now.getTime();

    const trackedIds = new Set([
      ...this.lastAllotmentPollingAt.keys(),
      ...this.lastListingPriceCheckAt.keys(),
      ...this.lastAllotmentCheckReason.keys(),
      ...this.dispatchedNewIpoNotifs.values(),
      ...this.dispatchedOpenNotifs.keys(),
      ...this.dispatchedClosingTodayNotifs.keys(),
      ...this.dispatchedClosedNotifs.keys(),
      ...this.dispatchedAllotmentExpectedNotifs.keys(),
      ...this.dispatchedListingTodayNotifs.keys(),
      ...this.dispatchedListedPriceNotifs.values(),
    ]);

    const clearIdFromMaps = (id: string) => {
      this.lastAllotmentPollingAt.delete(id);
      this.lastListingPriceCheckAt.delete(id);
      this.lastAllotmentCheckReason.delete(id);
      this.dispatchedNewIpoNotifs.delete(id);
      this.dispatchedOpenNotifs.delete(id);
      this.dispatchedClosingTodayNotifs.delete(id);
      this.dispatchedClosedNotifs.delete(id);
      this.dispatchedAllotmentExpectedNotifs.delete(id);
      this.dispatchedListingTodayNotifs.delete(id);
      this.dispatchedListedPriceNotifs.delete(id);
    };

    for (const id of trackedIds) {
      const ipo = ipoMap.get(id);
      if (!ipo) {
        clearIdFromMaps(id);
        continue;
      }

      if (
        ipo.status === IpoStatus.WITHDRAWN ||
        ipo.status === IpoStatus.CANCELLED
      ) {
        clearIdFromMaps(id);
        continue;
      }

      const listingEvent = ipo.lifecycleEvents?.find(
        (e) => e.eventType === LifecycleEventType.LISTING,
      );
      if (listingEvent?.eventDate) {
        const listingAgeMs = nowMs - new Date(listingEvent.eventDate).getTime();
        if (listingAgeMs > maxAgeMs) {
          clearIdFromMaps(id);
        }
      }
    }
  }

  private async persistDiscoveredCode(
    ipo: RegistrarMetadataIpoRecord,
    adapterCode: string | undefined,
    discoveredCode: string,
    precomputedMetadata?: StoredRegistrarMetadata,
  ): Promise<boolean> {
    const cleanDiscoveredCode = sanitizeRegistrarIpoCode(discoveredCode);
    if (!cleanDiscoveredCode) {
      return false;
    }

    const storedMetadata =
      precomputedMetadata ??
      (await inspectStoredRegistrarMetadata(
        ipo,
        this.prisma,
        this.registry,
        this.logger,
      ));
    const reconciledRegistrar = reconcileStoredRegistrarMetadata(
      storedMetadata,
      adapterCode,
      this.registry,
    );

    if (!reconciledRegistrar) {
      this.logger.warn(
        `Rejected persisting discovered registrar code '${cleanDiscoveredCode}' for IPO ${ipo.id}: conflicting, disabled, unknown, or unresolved registrar metadata`,
      );
      return false;
    }

    const registrarToPersist = adapterCode?.trim() || reconciledRegistrar;

    return persistRegistrarCode({
      prisma: this.prisma,
      resolver: this.resolver,
      ipoId: ipo.id,
      registrarCode: registrarToPersist,
      discoveredCode: cleanDiscoveredCode,
      context: 'Timeline scheduler discovered code',
      logger: this.logger,
    });
  }

  /**
   * Performs detailed allotment-result availability check from the registrar's official lookup service.
   * Returns structured reason: confirmed | not_in_dropdown | registrar_unmapped | probe_timeout |
   * conflicting_metadata | disabled_by_config | probe_error | already_out.
   */
  public async checkAllotmentAvailabilityDetailed(
    ipo: Prisma.IpoGetPayload<{
      include: {
        company: true;
        lifecycleEvents: true;
        allotmentConfig: true;
      };
    }> &
      Pick<RegistrarMetadataIpoRecord, 'sourceIdentities' | 'participants'>,
    options: AllotmentAvailabilityCheckOptions = {},
  ): Promise<AllotmentAvailabilityDetail> {
    try {
      if (ipo.allotmentConfig?.enabled === false) {
        return {
          confirmed: false,
          reason: 'disabled_by_config',
          adapterCode: ipo.allotmentConfig?.registrar || undefined,
        };
      }

      const storedMetadata = await inspectStoredRegistrarMetadata(
        ipo,
        this.prisma,
        this.registry,
        this.logger,
      );

      if (storedMetadata.disabledByConfig) {
        return {
          confirmed: false,
          reason: 'disabled_by_config',
          adapterCode: ipo.allotmentConfig?.registrar || undefined,
        };
      }

      if (
        storedMetadata.hasUnrecognizedEntry ||
        storedMetadata.recognizedCodes.size > 1
      ) {
        return {
          confirmed: false,
          reason: 'conflicting_metadata',
          details: 'Unrecognized or conflicting registrar entries',
        };
      }

      if (storedMetadata.lookupFailed) {
        return {
          confirmed: false,
          reason: 'probe_error',
          details: 'Failed to inspect stored registrar metadata',
        };
      }

      const probeOptions = {
        requireLiveActiveList: true,
        skipIdentityPersistence: true,
        ...(options.skipForceRefresh ? { skipForceRefresh: true } : {}),
      };

      const resolved = await this.resolver.resolveAdapter(
        ipo.id,
        undefined,
        probeOptions,
      );

      if (!resolved || !resolved.adapter) {
        return {
          confirmed: false,
          reason: 'registrar_unmapped',
          details: 'Unable to resolve registrar adapter',
        };
      }

      const { adapter, registrarIpoCode } = resolved;
      const reconciledBeforeProbe = reconcileStoredRegistrarMetadata(
        storedMetadata,
        adapter.code,
        this.registry,
      );

      if (!reconciledBeforeProbe) {
        return {
          confirmed: false,
          reason: 'conflicting_metadata',
          adapterCode: adapter.code,
          details:
            'Resolved adapter conflicts with stored registrar metadata',
        };
      }

      const sanitizedCode = sanitizeRegistrarIpoCode(registrarIpoCode);

      if (typeof adapter.resolveRegistrarIpoCode !== 'function') {
        return {
          confirmed: false,
          reason: 'probe_error',
          adapterCode: adapter.code,
          details: 'Adapter does not support live code resolution',
        };
      }

      const checkRequest: CheckAllotmentRequest = {
        ipoId: ipo.id,
        registrarIpoCode: sanitizedCode,
        identifierType: AllotmentIdentifierType.PAN,
        identifierValue: '', // No fake applicant PAN or identifier sent
        companyName: ipo.company.displayName,
        companyLegalName: ipo.company.legalName,
        symbol: ipo.symbol || undefined,
        requireLiveActiveList: true,
        ...(options.skipForceRefresh ? { skipForceRefresh: true } : {}),
      };

      let result: string | NormalizedAllotmentResult | null | undefined = null;
      try {
        result = await adapter.resolveRegistrarIpoCode(checkRequest);
      } catch (probeErr: unknown) {
        const errMsg = (probeErr as Error)?.message || String(probeErr);
        if (
          errMsg.toLowerCase().includes('timeout') ||
          errMsg.toLowerCase().includes('timed out')
        ) {
          return {
            confirmed: false,
            reason: 'probe_timeout',
            adapterCode: adapter.code,
            details: errMsg,
          };
        }
        return {
          confirmed: false,
          reason: 'probe_error',
          adapterCode: adapter.code,
          details: errMsg,
        };
      }

      const discoveredCode =
        typeof result === 'string'
          ? this.extractValidRegistrarCode(result)
          : null;

      if (discoveredCode) {
        // Run single canary check via adapter.checkAllotment() with dummy PAN
        if (typeof adapter.checkAllotment === 'function') {
          const canaryRequest: CheckAllotmentRequest = {
            ipoId: ipo.id,
            registrarIpoCode: discoveredCode,
            identifierType: AllotmentIdentifierType.PAN,
            identifierValue: CANARY_DUMMY_PAN,
            companyName: ipo.company.displayName,
            companyLegalName: ipo.company.legalName,
            symbol: ipo.symbol || undefined,
            requireLiveActiveList: true,
            ...(options.skipForceRefresh ? { skipForceRefresh: true } : {}),
          };

          let canaryResult: NormalizedAllotmentResult;
          try {
            canaryResult = await adapter.checkAllotment(canaryRequest);
          } catch (canaryErr: unknown) {
            const errMsg =
              (canaryErr as Error)?.message || String(canaryErr);
            if (
              errMsg.toLowerCase().includes('timeout') ||
              errMsg.toLowerCase().includes('timed out')
            ) {
              return {
                confirmed: false,
                reason: 'probe_timeout',
                adapterCode: adapter.code,
                discoveredCode,
                details: `Canary check timed out: ${errMsg}`,
              };
            }
            return {
              confirmed: false,
              reason: 'probe_error',
              adapterCode: adapter.code,
              discoveredCode,
              details: `Canary check error: ${errMsg}`,
            };
          }

          if (
            canaryResult.status === AllotmentStatus.APPLICATION_NOT_FOUND ||
            canaryResult.status === AllotmentStatus.ALLOTTED ||
            canaryResult.status === AllotmentStatus.PARTIALLY_ALLOTTED ||
            canaryResult.status === AllotmentStatus.NOT_ALLOTTED
          ) {
            await this.persistDiscoveredCode(
              ipo,
              adapter.code,
              discoveredCode,
              storedMetadata,
            );
            return {
              confirmed: true,
              reason: 'confirmed',
              adapterCode: adapter.code,
              discoveredCode,
            };
          }

          if (canaryResult.status === AllotmentStatus.NOT_YET_AVAILABLE) {
            await this.persistDiscoveredCode(
              ipo,
              adapter.code,
              discoveredCode,
              storedMetadata,
            );
            this.logger.log(
              `[Timeline Allotment Check] IPO '${ipo.company.displayName}' (${ipo.id}) present in ${adapter.code} dropdown (code: '${discoveredCode}') but allotment is not live yet (canary returned NOT_YET_AVAILABLE)`,
            );
            return {
              confirmed: false,
              reason: 'dropdown_present_allotment_not_live',
              adapterCode: adapter.code,
              discoveredCode,
              details:
                canaryResult.errorMessage ||
                'Allotment under process on registrar portal',
            };
          }

          return {
            confirmed: false,
            reason: 'probe_error',
            adapterCode: adapter.code,
            discoveredCode,
            details:
              canaryResult.errorMessage ||
              `Canary check returned status ${canaryResult.status}`,
          };
        }

        await this.persistDiscoveredCode(
          ipo,
          adapter.code,
          discoveredCode,
          storedMetadata,
        );
        return {
          confirmed: true,
          reason: 'confirmed',
          adapterCode: adapter.code,
          discoveredCode,
        };
      }

      return {
        confirmed: false,
        reason: 'not_in_dropdown',
        adapterCode: adapter.code,
      };
    } catch (err: unknown) {
      return {
        confirmed: false,
        reason: 'probe_error',
        details: (err as Error)?.message || String(err),
      };
    }
  }

  /**
   * Confirms actual allotment-result availability from the registrar's official lookup service.
   * Delegates to checkAllotmentAvailabilityDetailed.
   */
  public async confirmActualAllotmentAvailability(
    ipo: Prisma.IpoGetPayload<{
      include: {
        company: true;
        lifecycleEvents: true;
        allotmentConfig: true;
      };
    }> &
      Pick<RegistrarMetadataIpoRecord, 'sourceIdentities' | 'participants'>,
    options: AllotmentAvailabilityCheckOptions = {},
  ): Promise<boolean> {
    const detail = await this.checkAllotmentAvailabilityDetailed(ipo, options);
    return detail.confirmed;
  }

  /**
   * Manually checks all IPOs in ALLOTMENT_PENDING / CLOSED status with registrar lookup
   * and automatically transitions confirmed IPOs to ALLOTMENT_COMPLETED (Allotment Out).
   */
  public async checkAllotmentForAwaitedIpos(
    now: Date = new Date(),
  ): Promise<{
    totalChecked: number;
    totalUpdated: number;
    results: Array<{
      id: string;
      displayName: string;
      allotmentOut: boolean;
    }>;
  }> {
    const awaitedIpos = await this.prisma.ipo.findMany({
      where: {
        publicationStatus: PublicationStatus.PUBLISHED,
        OR: [
          {
            status: {
              in: [IpoStatus.ALLOTMENT_PENDING, IpoStatus.CLOSED],
            },
          },
          {
            status: {
              in: [IpoStatus.OPEN, IpoStatus.CLOSING_TODAY],
            },
            lifecycleEvents: {
              some: {
                eventType: {
                  in: [
                    LifecycleEventType.CLOSE,
                    LifecycleEventType.BASIS_OF_ALLOTMENT,
                  ],
                },
                eventDate: {
                  lte: now,
                },
              },
            },
          },
        ],
        status: {
          notIn: [IpoStatus.WITHDRAWN, IpoStatus.CANCELLED],
        },
      },
      include: {
        company: true,
        lifecycleEvents: true,
        allotmentConfig: true,
        sourceIdentities: {
          include: {
            source: true,
          },
        },
        participants: {
          where: {
            role: ParticipantRole.REGISTRAR,
          },
        },
      },
    });

    const results: Array<{
      id: string;
      displayName: string;
      allotmentOut: boolean;
    }> = [];
    let totalUpdated = 0;

    const todayIstStr = getNowInIST(now).dateStr;
    const eligibleIpos = awaitedIpos.filter((ipo) => {
      if (
        ipo.status === IpoStatus.OPEN ||
        ipo.status === IpoStatus.CLOSING_TODAY
      ) {
        const closeEvt = ipo.lifecycleEvents?.find(
          (e) => e.eventType === LifecycleEventType.CLOSE,
        );
        const allotEvt = ipo.lifecycleEvents?.find(
          (e) => e.eventType === LifecycleEventType.BASIS_OF_ALLOTMENT,
        );
        const closeDateStr = closeEvt?.eventDate
          ? closeEvt.eventDate.toISOString().slice(0, 10)
          : undefined;
        const allotDateStr = allotEvt?.eventDate
          ? allotEvt.eventDate.toISOString().slice(0, 10)
          : undefined;

        const isPastCloseCutoff = closeDateStr
          ? now >= createISTDateTime(closeDateStr, 17, 0, 0)
          : false;
        const isPastAllotmentDay = allotDateStr
          ? allotDateStr < todayIstStr
          : false;

        return isPastCloseCutoff || isPastAllotmentDay;
      }
      return true;
    });

    for (const ipo of eligibleIpos) {
      const checkDetail = await this.checkAllotmentAvailabilityDetailed(ipo);
      const isConfirmed = checkDetail.confirmed;
      if (isConfirmed) {
        if (checkDetail.discoveredCode && checkDetail.adapterCode) {
          await this.persistDiscoveredCode(
            ipo,
            checkDetail.adapterCode,
            checkDetail.discoveredCode,
          );
        }
        const updatePayload: Prisma.IpoUpdateManyMutationInput = {
          status: IpoStatus.ALLOTMENT_COMPLETED,
        };
        if (!ipo.allotmentResultAvailableAt) {
          updatePayload.allotmentResultAvailableAt = now;
        }

        const updated = await this.prisma.ipo.updateMany({
          where: {
            id: ipo.id,
            status: {
              in: [
                IpoStatus.CLOSED,
                IpoStatus.ALLOTMENT_PENDING,
                IpoStatus.OPEN,
                IpoStatus.CLOSING_TODAY,
              ],
            },
          },
          data: updatePayload,
        });

        if (updated.count > 0) {
          totalUpdated += updated.count;
          this.lastAllotmentPollingAt.delete(ipo.id);
          this.lastAllotmentCheckReason.delete(ipo.id);
          this.logger.log(
            `[Manual Allotment Check] Confirmed allotment results live for IPO '${ipo.company.displayName}' (${ipo.id}). Transitioned to ALLOTMENT_COMPLETED (ALLOTMENT_OUT)`,
          );
          await recordStatusChangeAudit(this.prisma, {
            ipoId: ipo.id,
            fromStatus: ipo.status,
            toStatus: IpoStatus.ALLOTMENT_COMPLETED,
            sourceCode: checkDetail.adapterCode,
            sourceReference: `manual:allotment-check-awaited:${checkDetail.adapterCode || 'UNKNOWN'}`,
            detectedAt: now,
          });

          // Coordinate Allotment Out (Free users) + Pro-only automatic allotment checks
          this.dispatchAllotmentOutAndAutoChecks(ipo.id);
        }
        results.push({
          id: ipo.id,
          displayName: ipo.company.displayName,
          allotmentOut: true,
        });
      } else {
        results.push({
          id: ipo.id,
          displayName: ipo.company.displayName,
          allotmentOut: false,
        });
      }
    }

    if (totalUpdated > 0) {
      this.ipoSyncVersion?.bumpVersion({
        reason: 'scheduler:check-awaited-ipos',
      });
    }

    return {
      totalChecked: eligibleIpos.length,
      totalUpdated,
      results,
    };
  }

  private dispatchAllotmentOutAndAutoChecks(ipoId: string): void {
    if (this.autoAllotmentDispatcher) {
      this.autoAllotmentDispatcher.dispatchAllotmentOutAndAutoChecks(ipoId);
      return;
    }

    executeAllotmentOutAndAutoChecksDispatch(ipoId, {
      prisma: this.prisma,
      allotmentJobService: this.allotmentJobService,
      notificationOrchestrator: this.notificationOrchestrator,
      logger: this.logger,
    });
  }

  /**
   * Automatically discovers applied users (with saved PANs and eligible tier) for an IPO
   * and queues background allotment checks upon ALLOTMENT_OUT.
   * Strictly performs zero auto allotment checks when no applications exist for `ipoId`.
   */
  public async triggerAutomaticUserAllotmentChecks(ipoId: string): Promise<number> {
    if (this.autoAllotmentDispatcher) {
      return this.autoAllotmentDispatcher.triggerAutomaticUserAllotmentChecks(
        ipoId,
      );
    }

    return executeTriggerAutomaticUserAllotmentChecks(ipoId, {
      prisma: this.prisma,
      allotmentJobService: this.allotmentJobService,
      notificationOrchestrator: this.notificationOrchestrator,
      logger: this.logger,
    });
  }
}
