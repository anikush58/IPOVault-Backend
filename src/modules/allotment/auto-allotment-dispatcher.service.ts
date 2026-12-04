import {
  forwardRef,
  Inject,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { NotificationOrchestratorService } from '../notifications/notification-orchestrator.service';
import { AllotmentJobService } from './allotment-job.service';
import { AllotmentIdentifierType } from './allotment.types';

const WAVE1_PRIORITY = 2; // Lower numeric priority executes before Wave 2 in BullMQ (1 = manual)
const WAVE2_PRIORITY = 10;

export interface AutoAllotmentTriggerDeps {
  prisma: PrismaService;
  allotmentJobService?: Pick<AllotmentJobService, 'createJob'>;
  notificationOrchestrator?: Pick<
    NotificationOrchestratorService,
    'processAllotmentOutEvent'
  >;
  logger?: Logger;
}

/**
 * Shared single-source-of-truth helper for dispatching Free/Applied "Allotment Out" alerts
 * and application-scoped automatic allotment checks upon confirmation of ALLOTMENT_COMPLETED.
 *
 * Strictly enforces:
 * - Zero auto allotment checks for any tier when no users have applied to `ipoId`.
 * - Only applicants with at least one saved PAN (UserSavedPan) are queued for checking.
 * - PRO-only checking unless LAUNCH_PRO_ENABLED=true in backend env.
 */
export async function executeTriggerAutomaticUserAllotmentChecks(
  ipoId: string,
  deps: AutoAllotmentTriggerDeps,
): Promise<number> {
  const { prisma, allotmentJobService, logger } = deps;
  if (!allotmentJobService) {
    logger?.debug(
      `triggerAutomaticUserAllotmentChecks: AllotmentJobService not available, skipping automatic checks for ${ipoId}`,
    );
    return 0;
  }

  try {
    const prismaAny = prisma as unknown as {
      userIpoApplication?: {
        findMany?: (args: unknown) => Promise<Array<{ userId?: string | null }>>;
      };
      ipoApplication?: {
        findMany?: (args: unknown) => Promise<Array<{ userId?: string | null }>>;
      };
      userEntitlement?: {
        findMany?: (args: unknown) => Promise<Array<{ userId?: string | null }>>;
      };
    };

    const [syncedApplications, legacyApplications, investmentUsers] =
      await Promise.all([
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
        prisma.ipoInvestment.findMany({
          where: { ipoId },
          select: { brokerAccount: { select: { userId: true } } },
        }),
      ]);

    const appliedUserIds = new Set<string>();
    for (const inv of investmentUsers) {
      const uid = inv.brokerAccount?.userId?.trim();
      if (uid) appliedUserIds.add(uid);
    }
    for (const app of syncedApplications) {
      const uid = app?.userId?.trim();
      if (uid) appliedUserIds.add(uid);
    }
    for (const app of legacyApplications) {
      const uid = app?.userId?.trim();
      if (uid) appliedUserIds.add(uid);
    }

    // Strict business rule: if no IPO applications/investments exist for this IPO,
    // perform zero auto allotment checks for any tier of users.
    if (appliedUserIds.size === 0) {
      logger?.debug(
        `triggerAutomaticUserAllotmentChecks: No applications found for IPO ${ipoId}; skipping auto-checks for all tiers`,
      );
      return 0;
    }

    const candidateList = Array.from(appliedUserIds);

    // Filter to applied users who also have at least one saved PAN on the backend
    const savedPanRows = await prisma.userSavedPan.findMany({
      where: { userId: { in: candidateList } },
      select: { userId: true },
      distinct: ['userId'],
    });
    const savedPanUserSet = new Set(
      savedPanRows.map((sp) => sp.userId?.trim()).filter(Boolean) as string[],
    );

    const panReadyUserIds = candidateList.filter((uid) =>
      savedPanUserSet.has(uid),
    );
    if (panReadyUserIds.length === 0) {
      logger?.debug(
        `triggerAutomaticUserAllotmentChecks: Applicants for IPO ${ipoId} have no saved PANs; skipping auto-checks`,
      );
      return 0;
    }

    // Enforce Pro-only automatic allotment checks unless LAUNCH_PRO_ENABLED=true
    let proUserIdSet: Set<string> | null = null;
    const launchProActive = process.env.LAUNCH_PRO_ENABLED === 'true';
    if (
      !launchProActive &&
      typeof prismaAny.userEntitlement?.findMany === 'function'
    ) {
      const proRows = await prismaAny.userEntitlement.findMany({
        where: {
          tier: 'PRO',
          revokedAt: null,
          userId: { in: panReadyUserIds },
        },
        select: { userId: true },
      });
      proUserIdSet = new Set(
        proRows.map((r) => r.userId?.trim()).filter(Boolean) as string[],
      );
    }

    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const eligibleUsers: string[] = [];
    for (const userId of panReadyUserIds) {
      if (proUserIdSet && !proUserIdSet.has(userId)) {
        continue;
      }
      const existingJob = await prisma.allotmentCheckJob.findFirst({
        where: {
          ipoId,
          userId,
          createdAt: { gte: oneDayAgo },
        },
      });
      if (!existingJob) {
        eligibleUsers.push(userId);
      }
    }

    if (eligibleUsers.length === 0) {
      return 0;
    }

    const rawBatchSize = Number(process.env.ALLOTMENT_WAVE2_BATCH_SIZE);
    const batchSize =
      Number.isFinite(rawBatchSize) && rawBatchSize > 0
        ? Math.floor(rawBatchSize)
        : 25;

    const wave1Users = eligibleUsers.slice(0, batchSize);
    const wave2Users = eligibleUsers.slice(batchSize);

    let queuedCount = 0;

    // Wave 1: Immediate high-priority dispatch for first batch of applied users
    for (const userId of wave1Users) {
      try {
        await allotmentJobService.createJob(
          { ipoId, identifierType: AllotmentIdentifierType.PAN },
          userId,
          { priority: WAVE1_PRIORITY, delayMs: 0 },
        );
        queuedCount++;
        logger?.log(
          `[Auto Allotment Check] Queued Wave 1 immediate check for applicant ${userId} on IPO ${ipoId}`,
        );
      } catch (jobErr: unknown) {
        logger?.debug(
          `Wave 1 automated allotment check could not be queued for user ${userId} on IPO ${ipoId}: ${(jobErr as Error)?.message || jobErr}`,
        );
      }
    }

    // Wave 2: Staggered delayed overflow batches when applicant volume exceeds batchSize
    if (wave2Users.length > 0) {
      const rawInitialDelay = Number(
        process.env.ALLOTMENT_WAVE2_INITIAL_DELAY_MS,
      );
      const initialDelayMs =
        Number.isFinite(rawInitialDelay) && rawInitialDelay >= 0
          ? Math.floor(rawInitialDelay)
          : 30_000;

      const rawStaggerWindow = Number(
        process.env.ALLOTMENT_WAVE2_STAGGER_WINDOW_MS,
      );
      const staggerWindowMs =
        Number.isFinite(rawStaggerWindow) && rawStaggerWindow >= 0
          ? Math.floor(rawStaggerWindow)
          : 600_000;

      const batches: string[][] = [];
      for (let i = 0; i < wave2Users.length; i += batchSize) {
        batches.push(wave2Users.slice(i, i + batchSize));
      }

      const totalBatches = batches.length;
      for (let batchIdx = 0; batchIdx < totalBatches; batchIdx++) {
        const batchDelayMs =
          totalBatches === 1
            ? initialDelayMs
            : initialDelayMs +
              Math.round(
                (batchIdx / (totalBatches - 1)) *
                  Math.max(0, staggerWindowMs - initialDelayMs),
              );

        for (const userId of batches[batchIdx]) {
          try {
            await allotmentJobService.createJob(
              { ipoId, identifierType: AllotmentIdentifierType.PAN },
              userId,
              { priority: WAVE2_PRIORITY, delayMs: batchDelayMs },
            );
            queuedCount++;
            logger?.log(
              `[Auto Allotment Check] Queued Wave 2 overflow check (batch ${batchIdx + 1}/${totalBatches}, delay=${batchDelayMs}ms) for applicant ${userId} on IPO ${ipoId}`,
            );
          } catch (jobErr: unknown) {
            logger?.debug(
              `Wave 2 automated allotment check could not be queued for user ${userId} on IPO ${ipoId}: ${(jobErr as Error)?.message || jobErr}`,
            );
          }
        }
      }
    }

    return queuedCount;
  } catch (err: unknown) {
    logger?.error(
      `Failed to trigger automated user allotment checks for IPO ${ipoId} (isolated): ${(err as Error)?.message || err}`,
      (err as Error)?.stack,
    );
    return 0;
  }
}

export function executeAllotmentOutAndAutoChecksDispatch(
  ipoId: string,
  deps: AutoAllotmentTriggerDeps,
): void {
  const { notificationOrchestrator, allotmentJobService, logger } = deps;

  if (notificationOrchestrator) {
    const promise = allotmentJobService
      ? notificationOrchestrator.processAllotmentOutEvent(ipoId)
      : notificationOrchestrator.processAllotmentOutEvent(ipoId, {
          excludeAutoCheckedProUsers: false,
        });
    promise.catch((notifErr: unknown) => {
      logger?.error(
        `Failed to orchestrate allotment out notification for IPO ${ipoId} (isolated): ${(notifErr as Error)?.message || notifErr}`,
      );
    });
  }

  executeTriggerAutomaticUserAllotmentChecks(ipoId, deps).catch(
    (checkErr: unknown) => {
      logger?.error(
        `Failed to trigger automatic user allotment checks for IPO ${ipoId} (isolated): ${(checkErr as Error)?.message || checkErr}`,
      );
    },
  );
}

@Injectable()
export class AutoAllotmentDispatcherService {
  private readonly logger = new Logger(AutoAllotmentDispatcherService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(forwardRef(() => AllotmentJobService))
    private readonly allotmentJobService?: AllotmentJobService,
    @Optional()
    @Inject(forwardRef(() => NotificationOrchestratorService))
    private readonly notificationOrchestrator?: NotificationOrchestratorService,
  ) {}

  dispatchAllotmentOutAndAutoChecks(ipoId: string): void {
    executeAllotmentOutAndAutoChecksDispatch(ipoId, {
      prisma: this.prisma,
      allotmentJobService: this.allotmentJobService,
      notificationOrchestrator: this.notificationOrchestrator,
      logger: this.logger,
    });
  }

  triggerAutomaticUserAllotmentChecks(ipoId: string): Promise<number> {
    return executeTriggerAutomaticUserAllotmentChecks(ipoId, {
      prisma: this.prisma,
      allotmentJobService: this.allotmentJobService,
      notificationOrchestrator: this.notificationOrchestrator,
      logger: this.logger,
    });
  }
}
