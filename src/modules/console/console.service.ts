import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { NotificationDeliveryOperationsService } from '../notifications/notification-delivery-operations.service';
import {
  Prisma,
  SourceType,
  SyncItemAction,
  SyncTriggerType,
} from '@prisma/client';
import { ConsoleDashboardSummaryDto } from './console.types';

@Injectable()
export class ConsoleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationOpsService: NotificationDeliveryOperationsService,
  ) {}

  /**
   * Aggregates top-level read-only backend observability metrics for the Console Dashboard.
   */
  async getDashboardSummary(): Promise<ConsoleDashboardSummaryDto> {
    const manualIpoWhere: Prisma.IpoWhereInput = {
      OR: [
        {
          sourceIdentities: {
            some: {
              OR: [
                {
                  source: {
                    code: {
                      in: [
                        'ADMIN',
                        'IPOGURU',
                        'IPOGURU_COMMERCIAL',
                        'IPO_GURU',
                        'IPOGURU_V2',
                        'ipoguru',
                        'admin',
                        'MANUAL',
                        'MANUAL_UPLOAD',
                      ],
                    },
                  },
                },
                {
                  source: {
                    sourceType: SourceType.SECONDARY,
                  },
                },
                {
                  source: {
                    code: {
                      contains: 'guru',
                      mode: 'insensitive' as Prisma.QueryMode,
                    },
                  },
                },
                {
                  source: {
                    code: {
                      contains: 'admin',
                      mode: 'insensitive' as Prisma.QueryMode,
                    },
                  },
                },
              ],
            },
          },
        },
        {
          sourceIdentities: {
            none: {},
          },
        },
      ],
    };

    const [
      totalIpos,
      ipoStatusGroup,
      ipoPubGroup,
      ipoSegmentGroup,
      ipoExchangeGroup,
      deliveredNotifs,
      allotmentJobStats,
      allotmentObsStats,
    ] = await Promise.all([
      this.prisma.ipo.count({ where: manualIpoWhere }),
      this.prisma.ipo.groupBy({
        by: ['status'],
        where: manualIpoWhere,
        _count: { id: true },
      }),
      this.prisma.ipo.groupBy({
        by: ['publicationStatus'],
        where: manualIpoWhere,
        _count: { id: true },
      }),
      this.prisma.ipo.groupBy({
        by: ['marketSegment'],
        where: manualIpoWhere,
        _count: { id: true },
      }),
      this.prisma.ipo.groupBy({
        by: ['exchange'],
        where: manualIpoWhere,
        _count: { id: true },
      }),
      this.notificationOpsService.getDeliveryOperationsSummary().catch(() => ({
        totalDeliveries: 0,
        deliveredCount: 0,
        failedCount: 0,
        pendingCount: 0,
        processingCount: 0,
        deliverySuccessRatePercentage: 100,
      })),
      this.prisma.allotmentCheckJob
        .groupBy({
          by: ['status'],
          _count: { id: true },
        })
        .catch(() => []),
      this.prisma.allotmentCheckJobItem
        .groupBy({
          by: ['status'],
          _count: { id: true },
        })
        .catch(() => []),
    ]);

    const statusMap = ipoStatusGroup.reduce(
      (acc, item) => {
        acc[item.status] = item._count.id;
        return acc;
      },
      {} as Record<string, number>,
    );

    const segmentMap = ipoSegmentGroup.reduce(
      (acc, item) => {
        acc[item.marketSegment] = item._count.id;
        return acc;
      },
      {} as Record<string, number>,
    );

    const exchangeMap = ipoExchangeGroup.reduce(
      (acc, item) => {
        acc[item.exchange] = item._count.id;
        return acc;
      },
      {} as Record<string, number>,
    );

    const jobCounts = allotmentJobStats.reduce(
      (acc, curr) => {
        acc[curr.status] = curr._count.id;
        return acc;
      },
      {} as Record<string, number>,
    );

    const obsCounts = allotmentObsStats.reduce(
      (acc, curr) => {
        acc[curr.status] = curr._count.id;
        return acc;
      },
      {} as Record<string, number>,
    );

    const pubMap = ipoPubGroup.reduce(
      (acc, item) => {
        acc[item.publicationStatus] = item._count.id;
        return acc;
      },
      {} as Record<string, number>,
    );

    return {
      ipoCounts: {
        total: totalIpos,
        upcoming: statusMap.UPCOMING || 0,
        open: (statusMap.OPEN || 0) + (statusMap.CLOSING_TODAY || 0),
        closed: statusMap.CLOSED || 0,
        listingSoon: statusMap.LISTING_PENDING || 0,
        withdrawn: statusMap.WITHDRAWN || 0,
        cancelled: statusMap.CANCELLED || 0,
      },
      publicationBreakdown: {
        published: pubMap.PUBLISHED || 0,
        draft: pubMap.DRAFT || 0,
        archived: pubMap.ARCHIVED || 0,
      },
      marketBreakdown: {
        mainboard: segmentMap.MAINBOARD || 0,
        sme: segmentMap.SME || 0,
      },
      exchangeBreakdown: {
        nse: exchangeMap.NSE || 0,
        bse: exchangeMap.BSE || 0,
        both: exchangeMap.BOTH || 0,
      },
      notifications: {
        totalDeliveries: deliveredNotifs.totalDeliveries,
        deliveredCount: deliveredNotifs.deliveredCount,
        failedCount: deliveredNotifs.failedCount,
        pendingCount: deliveredNotifs.pendingCount,
        processingCount: deliveredNotifs.processingCount,
        deliverySuccessRatePercentage:
          deliveredNotifs.deliverySuccessRatePercentage,
      },
      allotment: {
        totalJobs: Object.values(jobCounts).reduce((a, b) => a + b, 0),
        completedJobs: jobCounts['COMPLETED'] || 0,
        failedJobs: jobCounts['FAILED'] || 0,
        processingJobs:
          (jobCounts['PROCESSING'] || 0) + (jobCounts['PENDING'] || 0),
        totalObservations: Object.values(obsCounts).reduce((a, b) => a + b, 0),
        positiveAllotments:
          (obsCounts['ALLOTTED'] || 0) + (obsCounts['PARTIALLY_ALLOTTED'] || 0),
      },
    };
  }

  /**
   * Notification pipeline operational summary (100% Zero-Recipient Secrets).
   */
  async getNotificationOpsSummary() {
    return this.notificationOpsService.getDeliveryOperationsSummary();
  }

  /**
   * Allotment check operations aggregate summary (100% Zero-PAN / Zero-identifierHash).
   */
  async getAllotmentOpsSummary() {
    const [jobs, observations] = await Promise.all([
      this.prisma.allotmentCheckJob.groupBy({
        by: ['status'],
        _count: { id: true },
      }),
      this.prisma.allotmentCheckJobItem.groupBy({
        by: ['status'],
        _count: { id: true },
      }),
    ]);

    const jobCounts = jobs.reduce(
      (acc, curr) => {
        acc[curr.status] = curr._count.id;
        return acc;
      },
      {} as Record<string, number>,
    );

    const obsCounts = observations.reduce(
      (acc, curr) => {
        acc[curr.status] = curr._count.id;
        return acc;
      },
      {} as Record<string, number>,
    );

    return {
      totalJobs: Object.values(jobCounts).reduce((a, b) => a + b, 0),
      completedJobs: jobCounts['COMPLETED'] || 0,
      failedJobs: jobCounts['FAILED'] || 0,
      processingJobs:
        (jobCounts['PROCESSING'] || 0) + (jobCounts['PENDING'] || 0),
      totalObservations: Object.values(obsCounts).reduce((a, b) => a + b, 0),
      positiveAllotments:
        (obsCounts['ALLOTTED'] || 0) + (obsCounts['PARTIALLY_ALLOTTED'] || 0),
      jobStatusBreakdown: jobCounts,
      observationOutcomeBreakdown: obsCounts,
    };
  }

  /**
   * Paginated list of IPO sync runs for the Sync Activity Logs tab.
   */
  async getSyncRuns(trigger?: string, page = 1, limit = 20) {
    const where: Prisma.IpoSyncRunWhereInput = {};
    if (trigger && (trigger === 'AUTO' || trigger === 'MANUAL')) {
      where.trigger = trigger as SyncTriggerType;
    }
    const [total, runs] = await Promise.all([
      this.prisma.ipoSyncRun.count({ where }),
      this.prisma.ipoSyncRun.findMany({
        where,
        orderBy: { startedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return {
      data: runs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Detailed IPO items with field-level diffs for a specific sync run.
   */
  async getSyncRunDetails(runId: string, action?: string, q?: string, page = 1, limit = 50) {
    const run = await this.prisma.ipoSyncRun.findUnique({
      where: { id: runId },
    });
    if (!run) {
      throw new NotFoundException(`Sync run with ID ${runId} not found`);
    }

    const where: Prisma.IpoSyncLogItemWhereInput = { runId };
    if (action && (action === 'ADDED' || action === 'UPDATED' || action === 'FAILED')) {
      where.action = action as SyncItemAction;
    }
    if (q && q.trim()) {
      where.OR = [
        { ipoName: { contains: q.trim(), mode: 'insensitive' } },
        { externalSlug: { contains: q.trim(), mode: 'insensitive' } },
      ];
    }

    const [total, items] = await Promise.all([
      this.prisma.ipoSyncLogItem.count({ where }),
      this.prisma.ipoSyncLogItem.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      run,
      data: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }
}
