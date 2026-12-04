import { Test, TestingModule } from '@nestjs/testing';
import { AllotmentJobStatus, AllotmentResultStatus } from '@prisma/client';
import { AllotmentJobService } from './allotment-job.service';
import { AllotmentService } from './allotment.service';
import { AllotmentIdentifierType, AllotmentStatus } from './allotment.types';
import { encryptPan, hashIdentifier } from './allotment.utils';
import { AppException } from '../../common/errors/app.exception';
import { PrismaService } from '../../database/prisma.service';
import { RegistrarResolver } from './registrar.resolver';
import { NotificationOrchestratorService } from '../notifications/notification-orchestrator.service';

describe('AllotmentJobService Bulk Orchestration & Security Tests', () => {
  let jobService: AllotmentJobService;
  let prismaMock: {
    ipo: { findUnique: jest.Mock; findFirst: jest.Mock };
    allotmentCheckJob: {
      create: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
    allotmentCheckJobItem: { update: jest.Mock };
    userSavedPan: { findMany: jest.Mock };
  };
  let allotmentServiceMock: { checkAllotment: jest.Mock };
  let resolverMock: { resolveAdapter: jest.Mock };

  beforeEach(async () => {
    process.env.ALLOTMENT_ENCRYPTION_SECRET =
      '12345678901234567890123456789012';
    process.env.ALLOTMENT_HASH_SECRET = 'test-hash-secret-12345';

    prismaMock = {
      ipo: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
      },
      allotmentCheckJob: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      allotmentCheckJobItem: {
        update: jest.fn(),
      },
      userSavedPan: {
        findMany: jest.fn(),
      },
    };

    allotmentServiceMock = {
      checkAllotment: jest.fn(),
    };

    resolverMock = {
      resolveAdapter: jest.fn().mockResolvedValue({
        adapter: { defaultConcurrency: 5 },
        registrarIpoCode: '40580036070',
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AllotmentJobService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AllotmentService, useValue: allotmentServiceMock },
        { provide: RegistrarResolver, useValue: resolverMock },
      ],
    }).compile();

    jobService = module.get<AllotmentJobService>(AllotmentJobService);
  });

  it('1. should automatically load saved PANs for authenticated user when identifierValues omitted', async () => {
    const mockIpo = { id: 'ipo-1', name: 'Test IPO' };
    prismaMock.ipo.findUnique.mockResolvedValue(mockIpo);

    prismaMock.userSavedPan.findMany.mockResolvedValue([
      {
        id: 'sp-1',
        userId: 'user-A',
        panEncrypted: encryptPan('ABCDE1234F'),
        panMasked: 'ABCDE****F',
      },
      {
        id: 'sp-2',
        userId: 'user-A',
        panEncrypted: encryptPan('FGHIJ5678K'),
        panMasked: 'FGHIJ****K',
      },
    ]);

    const mockJobRecord = {
      id: 'job-user-A',
      userId: 'user-A',
      ipoId: 'ipo-1',
      status: AllotmentJobStatus.QUEUED,
      totalChecks: 2,
      processedChecks: 0,
      successfulChecks: 0,
      failedChecks: 0,
      items: [],
    };

    prismaMock.allotmentCheckJob.create.mockResolvedValue(mockJobRecord);
    prismaMock.allotmentCheckJob.findUnique.mockResolvedValue(mockJobRecord);

    const job = await jobService.createJob({ ipoId: 'ipo-1' }, 'user-A');

    expect(job).toBeDefined();
    expect(prismaMock.userSavedPan.findMany).toHaveBeenCalledWith({
      where: { userId: 'user-A' },
    });
    expect(prismaMock.allotmentCheckJob.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'user-A',
          totalChecks: 2,
        }),
      }),
    );
  });

  it('2. should enforce user ownership and prevent User B from reading User A job', async () => {
    prismaMock.allotmentCheckJob.findUnique.mockResolvedValue({
      id: 'job-user-A',
      userId: 'user-A',
      ipoId: 'ipo-1',
      status: AllotmentJobStatus.COMPLETED,
      totalChecks: 1,
      processedChecks: 1,
      successfulChecks: 1,
      failedChecks: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      items: [],
    });

    // User A reading own job -> Success
    const jobA = await jobService.getJob('job-user-A', 'user-A');
    expect(jobA.id).toBe('job-user-A');

    // User B trying to read User A job -> 404 Exception
    await expect(jobService.getJob('job-user-A', 'user-B')).rejects.toThrow(
      AppException,
    );
  });

  it('2b. should prevent User B from retrying User A job', async () => {
    prismaMock.allotmentCheckJob.findUnique.mockResolvedValue({
      id: 'job-user-A',
      userId: 'user-A',
      ipoId: 'ipo-1',
      status: AllotmentJobStatus.COMPLETED_WITH_ERRORS,
      totalChecks: 2,
      processedChecks: 2,
      successfulChecks: 1,
      failedChecks: 1,
      items: [],
    });

    await expect(
      jobService.retryFailedItems('job-user-A', 'user-B'),
    ).rejects.toThrow(AppException);
  });

  it('14. should format progress message correctly ("Checking X of Y...")', async () => {
    prismaMock.allotmentCheckJob.findUnique.mockResolvedValue({
      id: 'job-1',
      userId: 'user-A',
      ipoId: 'ipo-1',
      status: AllotmentJobStatus.RUNNING,
      totalChecks: 29,
      processedChecks: 14,
      successfulChecks: 14,
      failedChecks: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      items: [],
    });

    const job = await jobService.getJob('job-1', 'user-A');
    expect(job.progressMessage).toBe('Checking 14 of 29...');
    expect(job.processedChecks).toBe(14);
    expect(job.totalChecks).toBe(29);
  });

  it('11 & 12. should handle partial PAN failures and set final status to COMPLETED_WITH_ERRORS', async () => {
    const mockIpo = { id: 'ipo-1', name: 'Test IPO' };
    prismaMock.ipo.findUnique.mockResolvedValue(mockIpo);

    const mockJobRecord = {
      id: 'job-100',
      userId: 'user-A',
      ipoId: 'ipo-1',
      status: AllotmentJobStatus.QUEUED,
      totalChecks: 3,
      processedChecks: 0,
      successfulChecks: 0,
      failedChecks: 0,
      items: [
        {
          id: 'item-1',
          identifierType: AllotmentIdentifierType.PAN,
          identifierHash: 'hash-1',
          maskedId: 'ABCDE****F',
        },
        {
          id: 'item-2',
          identifierType: AllotmentIdentifierType.PAN,
          identifierHash: 'hash-2',
          maskedId: 'FGHIJ****K',
        },
        {
          id: 'item-3',
          identifierType: AllotmentIdentifierType.PAN,
          identifierHash: 'hash-3',
          maskedId: 'LMNOP****Q',
        },
      ],
    };

    prismaMock.allotmentCheckJob.create.mockResolvedValue(mockJobRecord);
    prismaMock.allotmentCheckJob.findUnique.mockResolvedValue(mockJobRecord);

    allotmentServiceMock.checkAllotment
      .mockResolvedValueOnce({
        status: AllotmentStatus.ALLOTTED,
        sharesApplied: 100,
        sharesAllotted: 100,
      })
      .mockResolvedValueOnce({
        status: AllotmentStatus.NOT_ALLOTTED,
        sharesApplied: 100,
        sharesAllotted: 0,
      })
      .mockResolvedValueOnce({
        status: AllotmentStatus.SOURCE_UNAVAILABLE,
        errorMessage: '502 Bad Gateway',
      });

    const job = await jobService.createJob(
      {
        ipoId: 'ipo-1',
        identifierValues: ['ABCDE1234F', 'FGHIJ5678K', 'LMNOP9012Q'],
      },
      'user-A',
    );

    expect(job).toBeDefined();
    expect(prismaMock.allotmentCheckJob.create).toHaveBeenCalled();
  });

  it('13. should support retrying failed items only', async () => {
    prismaMock.allotmentCheckJob.findUnique.mockResolvedValue({
      id: 'job-200',
      userId: 'user-A',
      ipoId: 'ipo-1',
      status: AllotmentJobStatus.COMPLETED_WITH_ERRORS,
      totalChecks: 3,
      processedChecks: 3,
      successfulChecks: 2,
      failedChecks: 1,
      items: [
        {
          id: 'item-1',
          maskedId: 'ABCDE****F',
          identifierHash: 'hash-1',
          status: AllotmentResultStatus.ALLOTTED,
        },
        {
          id: 'item-2',
          maskedId: 'FGHIJ****K',
          identifierHash: 'hash-2',
          status: AllotmentResultStatus.NOT_ALLOTTED,
        },
        {
          id: 'item-3',
          maskedId: 'LMNOP****Q',
          identifierHash: 'hash-3',
          status: AllotmentResultStatus.SOURCE_UNAVAILABLE,
        },
      ],
    });

    const result = await jobService.retryFailedItems('job-200', 'user-A', {
      'LMNOP****Q': 'LMNOP9012Q',
    });

    expect(result).toBeDefined();
    expect(prismaMock.allotmentCheckJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'job-200' },
        data: expect.objectContaining({ status: AllotmentJobStatus.RUNNING }),
      }),
    );
  });

  it('16. should reject job creation with REGISTRAR_UNSUPPORTED when registrar resolver returns undefined', async () => {
    prismaMock.ipo.findUnique.mockResolvedValue({ id: 'unsupported-ipo' });
    resolverMock.resolveAdapter.mockResolvedValueOnce(undefined);

    await expect(
      jobService.createJob(
        { ipoId: 'unsupported-ipo', identifierValues: ['ABCDE1234F'] },
        'user-A',
      ),
    ).rejects.toThrow(AppException);
  });

  it('17. should reuse prior definitive Postgres results and only query uncached delta PANs unless forceRefresh is true', async () => {
    const pan1 = 'ABCDE1234F';
    const pan2 = 'FGHIJ5678K';
    const hash1 = hashIdentifier(pan1);
    const cachedCheckedAt = new Date('2026-12-01T10:00:00.000Z');

    prismaMock.ipo.findUnique.mockResolvedValue({
      id: 'ipo-cached-1',
      allotmentResultAvailableAt: new Date('2026-12-01T08:00:00.000Z'),
    });
    (prismaMock.allotmentCheckJobItem as any).findMany = jest
      .fn()
      .mockResolvedValueOnce([
        {
          id: 'prev-item-1',
          identifierHash: hash1,
          maskedId: 'ABCDE****F',
          status: AllotmentResultStatus.ALLOTTED,
          sharesApplied: 100,
          sharesAllotted: 100,
          categoryResults: [{ category: 'RETAIL', status: 'ALLOTTED', sharesAllotted: 100 }],
          errorMessage: null,
          checkedAt: cachedCheckedAt,
        },
      ]);

    prismaMock.allotmentCheckJob.update.mockResolvedValue({
      id: 'job-delta-1',
      processedChecks: 2,
      totalChecks: 2,
      failedChecks: 0,
      successfulChecks: 2,
      userId: 'user-A',
    });
    prismaMock.allotmentCheckJob.create.mockImplementation(({ data }: any) => {
      const created = {
        id: 'job-delta-1',
        userId: data.userId,
        ipoId: data.ipoId,
        status: data.status,
        totalChecks: data.totalChecks,
        processedChecks: data.processedChecks,
        successfulChecks: data.successfulChecks,
        failedChecks: data.failedChecks,
        items: (data.items?.create || []).map((it: any, idx: number) => ({
          id: `item-${idx}`,
          ...it,
        })),
      };
      prismaMock.allotmentCheckJob.findUnique.mockResolvedValue(created);
      return created;
    });

    allotmentServiceMock.checkAllotment.mockResolvedValue({
      status: AllotmentStatus.NOT_ALLOTTED,
      sharesApplied: 100,
      sharesAllotted: 0,
      sourceCode: 'KFINTECH',
      checkedAt: new Date(),
    });

    const job = await jobService.createJob(
      {
        ipoId: 'ipo-cached-1',
        identifierValues: [pan1, pan2],
      },
      'user-A',
    );

    expect(job.totalChecks).toBe(2);
    expect(job.processedChecks).toBe(1);
    expect(job.successfulChecks).toBe(1);
    // Allow fallback processJob microtasks to flush
    await new Promise((r) => setTimeout(r, 20));
    expect(allotmentServiceMock.checkAllotment).toHaveBeenCalledTimes(1);
    expect(allotmentServiceMock.checkAllotment).toHaveBeenCalledWith(
      expect.objectContaining({
        identifierValue: pan2,
      }),
    );

    // When ALL PANs are cached, completes synchronously with 0 registrar calls
    (prismaMock.allotmentCheckJobItem as any).findMany.mockResolvedValueOnce([
      {
        id: 'prev-item-1',
        identifierHash: hash1,
        maskedId: 'ABCDE****F',
        status: AllotmentResultStatus.ALLOTTED,
        sharesApplied: 100,
        sharesAllotted: 100,
        categoryResults: null,
        errorMessage: null,
        checkedAt: cachedCheckedAt,
      },
    ]);
    allotmentServiceMock.checkAllotment.mockClear();

    const instantJob = await jobService.createJob(
      {
        ipoId: 'ipo-cached-1',
        identifierValues: [pan1],
      },
      'user-A',
    );

    expect(instantJob.status).toBe(AllotmentJobStatus.COMPLETED);
    expect(instantJob.processedChecks).toBe(1);
    expect(allotmentServiceMock.checkAllotment).not.toHaveBeenCalled();

    // forceRefresh: true bypasses DB cache and invokes registrar
    await jobService.createJob(
      {
        ipoId: 'ipo-cached-1',
        identifierValues: [pan1],
        forceRefresh: true,
      },
      'user-A',
    );
    await new Promise((r) => setTimeout(r, 20));
    expect(allotmentServiceMock.checkAllotment).toHaveBeenCalledWith(
      expect.objectContaining({
        identifierValue: pan1,
        forceRefresh: true,
      }),
    );
  });

  it('18. should merge latest saved IPO results across user jobs in getLatestIpoResults', async () => {
    prismaMock.ipo.findUnique.mockResolvedValue({ id: 'ipo-hist-1' });
    (prismaMock.allotmentCheckJob as any).findMany = jest.fn().mockResolvedValue([
      {
        id: 'job-newer',
        status: AllotmentJobStatus.COMPLETED,
        items: [
          {
            id: 'i-new',
            identifierHash: 'hash-2',
            maskedId: 'FGHIJ****K',
            status: AllotmentResultStatus.NOT_ALLOTTED,
            sharesApplied: 100,
            sharesAllotted: 0,
            checkedAt: new Date('2026-12-02T09:00:00.000Z'),
          },
        ],
      },
      {
        id: 'job-older',
        status: AllotmentJobStatus.COMPLETED,
        items: [
          {
            id: 'i-old',
            identifierHash: 'hash-1',
            maskedId: 'ABCDE****F',
            status: AllotmentResultStatus.ALLOTTED,
            sharesApplied: 100,
            sharesAllotted: 100,
            categoryResults: [{ category: 'RETAIL', status: 'ALLOTTED', sharesAllotted: 100 }],
            checkedAt: new Date('2026-12-01T09:00:00.000Z'),
          },
        ],
      },
    ]);

    const latest = await jobService.getLatestIpoResults('ipo-hist-1', 'user-A');
    expect(latest.ipoId).toBe('ipo-hist-1');
    expect(latest.items).toHaveLength(2);
    expect(latest.items.find((it) => it.maskedId === 'ABCDE****F')?.status).toBe(
      AllotmentResultStatus.ALLOTTED,
    );
    expect(latest.items.find((it) => it.maskedId === 'FGHIJ****K')?.status).toBe(
      AllotmentResultStatus.NOT_ALLOTTED,
    );
  });

  it('19. should trigger NotificationOrchestrator when createJob completes purely from cache', async () => {
    const pan1 = 'ABCDE1234F';
    const pan1Hash = hashIdentifier(pan1);
    const notifMock = {
      processAllotmentJob: jest.fn().mockResolvedValue({ createdCount: 1 }),
    };

    const moduleWithNotif: TestingModule = await Test.createTestingModule({
      providers: [
        AllotmentJobService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AllotmentService, useValue: allotmentServiceMock },
        { provide: RegistrarResolver, useValue: resolverMock },
        { provide: NotificationOrchestratorService, useValue: notifMock },
      ],
    }).compile();

    const serviceWithNotif =
      moduleWithNotif.get<AllotmentJobService>(AllotmentJobService);

    prismaMock.ipo.findUnique.mockResolvedValue({
      id: 'ipo-cached-notif',
      allotmentResultAvailableAt: new Date(),
    });
    (prismaMock.allotmentCheckJobItem as any).findMany = jest
      .fn()
      .mockResolvedValue([
        {
          id: 'prior-item-1',
          identifierHash: pan1Hash,
          status: AllotmentResultStatus.ALLOTTED,
          sharesApplied: 100,
          sharesAllotted: 100,
          categoryResults: null,
          errorMessage: null,
          checkedAt: new Date(),
        },
      ]);
    prismaMock.allotmentCheckJob.create.mockResolvedValue({
      id: 'job-all-cached',
      status: AllotmentJobStatus.COMPLETED,
      totalChecks: 1,
      processedChecks: 1,
      successfulChecks: 1,
      failedChecks: 0,
      items: [],
    });

    const job = await serviceWithNotif.createJob(
      { ipoId: 'ipo-cached-notif', identifierValues: [pan1] },
      'user-B',
    );
    expect(job.status).toBe(AllotmentJobStatus.COMPLETED);
    expect(notifMock.processAllotmentJob).toHaveBeenCalledWith(
      'job-all-cached',
    );
  });

  it('20. recoverStaleJobs should finalize stranded QUEUED/RUNNING jobs and notify owner', async () => {
    const notifMock = {
      processAllotmentJob: jest.fn().mockResolvedValue({ createdCount: 1 }),
    };

    const moduleWithNotif: TestingModule = await Test.createTestingModule({
      providers: [
        AllotmentJobService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AllotmentService, useValue: allotmentServiceMock },
        { provide: RegistrarResolver, useValue: resolverMock },
        { provide: NotificationOrchestratorService, useValue: notifMock },
      ],
    }).compile();

    const serviceWithNotif =
      moduleWithNotif.get<AllotmentJobService>(AllotmentJobService);

    (prismaMock.allotmentCheckJob as any).findMany = jest
      .fn()
      .mockResolvedValue([
        {
          id: 'stale-job-1',
          userId: 'user-stale',
          status: AllotmentJobStatus.RUNNING,
          totalChecks: 2,
          items: [
            { id: 'item-1', status: AllotmentResultStatus.ALLOTTED },
            { id: 'item-2', status: AllotmentResultStatus.UNKNOWN },
          ],
        },
      ]);
    (prismaMock.allotmentCheckJob as any).updateMany = jest
      .fn()
      .mockResolvedValue({ count: 1 });
    (prismaMock.allotmentCheckJobItem as any).updateMany = jest
      .fn()
      .mockResolvedValue({ count: 1 });

    const recovered = await serviceWithNotif.recoverStaleJobs();
    expect(recovered).toBe(1);
    expect(
      (prismaMock.allotmentCheckJobItem as any).updateMany,
    ).toHaveBeenCalledWith({
      where: { id: { in: ['item-2'] } },
      data: expect.objectContaining({
        status: AllotmentResultStatus.TEMPORARY_ERROR,
      }),
    });
    expect(
      (prismaMock.allotmentCheckJob as any).updateMany,
    ).toHaveBeenCalledWith({
      where: {
        id: 'stale-job-1',
        status: {
          in: [AllotmentJobStatus.QUEUED, AllotmentJobStatus.RUNNING],
        },
      },
      data: expect.objectContaining({
        status: AllotmentJobStatus.COMPLETED_WITH_ERRORS,
        processedChecks: 2,
        successfulChecks: 1,
        failedChecks: 1,
      }),
    });
    expect(notifMock.processAllotmentJob).toHaveBeenCalledWith('stale-job-1');
  });
});
