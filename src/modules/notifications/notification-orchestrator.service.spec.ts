import { Test, TestingModule } from '@nestjs/testing';
import { AllotmentResultStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { DiscoveryQualityGateService } from '../discovery/discovery-quality-gate.service';
import { NotificationEventGenerator } from './notification-event.generator';
import { NotificationOrchestratorService } from './notification-orchestrator.service';
import { NotificationRepository } from './notification.repository';
import { NotificationType } from './notification.types';

describe('NotificationOrchestratorService Unit Tests (Phase 29.3)', () => {
  let service: NotificationOrchestratorService;

  const mockPrismaService = {
    ipoLifecycleEvent: {
      findMany: jest.fn(),
    },
    ipoChangeEvent: {
      findMany: jest.fn(),
    },
    ipo: {
      findUnique: jest.fn(),
    },
    allotmentCheckJobItem: {
      findUnique: jest.fn(),
    },
    allotmentCheckJob: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    userSavedPan: {
      findMany: jest.fn(),
    },
  };

  const mockRepository = {
    createNotification: jest.fn(),
  };

  const mockQualityGateService = {
    evaluateQualityGate: jest.fn(),
  };

  const mockIpo = {
    id: 'ipo-uuid-1',
    companyId: 'company-uuid-1',
    status: 'OPEN',
    symbol: 'ACME',
    lotSize: 100,
    priceBandHigh: '500.00',
    company: {
      id: 'company-uuid-1',
      legalName: 'Acme Technologies Ltd',
      displayName: 'Acme Tech',
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationOrchestratorService,
        NotificationEventGenerator,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: NotificationRepository, useValue: mockRepository },
        { provide: DiscoveryQualityGateService, useValue: mockQualityGateService },
      ],
    }).compile();

    service = module.get<NotificationOrchestratorService>(NotificationOrchestratorService);

    jest.clearAllMocks();
  });

  describe('A, B, C, D. Lifecycle Event Triggers', () => {
    it('A. Orchestrates OPEN lifecycle event and generates IPO_OPENED notification for target user', async () => {
      const openEvent = {
        id: 'event-open-1',
        ipoId: mockIpo.id,
        eventType: 'OPEN',
        eventDate: new Date('2026-09-10'),
        ipo: mockIpo,
      };

      mockPrismaService.ipoLifecycleEvent.findMany.mockResolvedValue([openEvent]);
      mockRepository.createNotification.mockResolvedValue({
        id: 'notif-1',
        type: NotificationType.IPO_OPENED,
      });

      const res = await service.processLifecycleEvents({
        ipoId: mockIpo.id,
        userId: 'user-123',
      });

      expect(res.evaluatedCount).toBe(1);
      expect(res.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-123',
          type: NotificationType.IPO_OPENED,
          deduplicationKey: `ipo_opened:${mockIpo.id}:event-open-1`,
        }),
      );
    });

    it('B. Orchestrates CLOSE lifecycle event and generates IPO_CLOSED notification', async () => {
      const closeEvent = {
        id: 'event-close-1',
        ipoId: mockIpo.id,
        eventType: 'CLOSE',
        eventDate: new Date('2026-09-12'),
        ipo: mockIpo,
      };

      mockPrismaService.ipoLifecycleEvent.findMany.mockResolvedValue([closeEvent]);
      mockRepository.createNotification.mockResolvedValue({
        id: 'notif-2',
        type: NotificationType.IPO_CLOSED,
      });

      const res = await service.processLifecycleEvents({
        ipoId: mockIpo.id,
        userId: 'user-123',
      });

      expect(res.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.IPO_CLOSED,
        }),
      );
    });

    it('C. Orchestrates LISTING lifecycle event when within 3-day window', async () => {
      const listingEvent = {
        id: 'event-listing-1',
        ipoId: mockIpo.id,
        eventType: 'LISTING',
        eventDate: new Date(), // Today -> within 3-day window
        ipo: mockIpo,
      };

      mockPrismaService.ipoLifecycleEvent.findMany.mockResolvedValue([listingEvent]);
      mockRepository.createNotification.mockResolvedValue({
        id: 'notif-3',
        type: NotificationType.IPO_LISTING_SOON,
      });

      const res = await service.processLifecycleEvents({
        ipoId: mockIpo.id,
        userId: 'user-123',
      });

      expect(res.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.IPO_LISTING_SOON,
        }),
      );
    });

    it('D. Repeated lifecycle evaluation is idempotent', async () => {
      const openEvent = {
        id: 'event-open-1',
        ipoId: mockIpo.id,
        eventType: 'OPEN',
        eventDate: new Date('2026-09-10'),
        ipo: mockIpo,
      };

      mockPrismaService.ipoLifecycleEvent.findMany.mockResolvedValue([openEvent]);
      // First call creates item, second call repository returns null due to unique deduplication key
      mockRepository.createNotification
        .mockResolvedValueOnce({ id: 'notif-1' })
        .mockResolvedValueOnce(null);

      const res1 = await service.processLifecycleEvents({ userId: 'user-123' });
      expect(res1.createdCount).toBe(1);

      const res2 = await service.processLifecycleEvents({ userId: 'user-123' });
      expect(res2.createdCount).toBe(0);
      expect(res2.suppressedCount).toBe(1);
    });
  });

  describe('E, F. Change-Event Triggers', () => {
    it('E. Orchestrates IpoChangeEvent and generates IPO_DATA_CHANGED notification', async () => {
      const changeEvent = {
        id: 'change-1',
        ipoId: mockIpo.id,
        fieldName: 'priceBandHigh',
        oldValue: '450.00',
        newValue: '500.00',
        detectedAt: new Date(),
        changeType: 'PRICE_BAND_CHANGED',
        ipo: mockIpo,
      };

      mockPrismaService.ipoChangeEvent.findMany.mockResolvedValue([changeEvent]);
      mockRepository.createNotification.mockResolvedValue({
        id: 'notif-change',
        type: NotificationType.IPO_DATA_CHANGED,
      });

      const res = await service.processChangeEvents({
        ipoId: mockIpo.id,
        userId: 'user-123',
      });

      expect(res.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.IPO_DATA_CHANGED,
          deduplicationKey: `ipo_data_changed:${mockIpo.id}:change-1`,
        }),
      );
    });

    it('F. Repeated change event processing is idempotent', async () => {
      const changeEvent = {
        id: 'change-1',
        ipoId: mockIpo.id,
        fieldName: 'lotSize',
        oldValue: '50',
        newValue: '100',
        detectedAt: new Date(),
        changeType: 'LOT_SIZE_CHANGED',
        ipo: mockIpo,
      };

      mockPrismaService.ipoChangeEvent.findMany.mockResolvedValue([changeEvent]);
      mockRepository.createNotification.mockResolvedValue(null); // Already exists

      const res = await service.processChangeEvents({ userId: 'user-123' });
      expect(res.createdCount).toBe(0);
      expect(res.suppressedCount).toBe(1);
    });
  });

  describe('G, H, I, J, K. Quality Gate Triggers & Preference Suppression', () => {
    it('G. Generates quality warning notification for NEEDS_REVIEW status', async () => {
      mockQualityGateService.evaluateQualityGate.mockResolvedValue({
        ipoId: mockIpo.id,
        status: 'NEEDS_REVIEW',
        blockers: [{ message: 'Missing DRHP link' }],
        warnings: [],
      });
      mockPrismaService.ipo.findUnique.mockResolvedValue(mockIpo);
      mockRepository.createNotification.mockResolvedValue({ id: 'notif-q' });

      const res = await service.processQualityGate({
        ipoId: mockIpo.id,
        userId: 'user-123',
      });

      expect(res.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.IPO_DATA_QUALITY_WARNING,
          deduplicationKey: `ipo_quality_warning:${mockIpo.id}:NEEDS_REVIEW`,
        }),
      );
    });

    it('H. Generates quality warning notification for INCOMPLETE status', async () => {
      mockQualityGateService.evaluateQualityGate.mockResolvedValue({
        ipoId: mockIpo.id,
        status: 'INCOMPLETE',
        blockers: [{ message: 'Missing issue price band' }],
        warnings: [],
      });
      mockPrismaService.ipo.findUnique.mockResolvedValue(mockIpo);
      mockRepository.createNotification.mockResolvedValue({ id: 'notif-q2' });

      const res = await service.processQualityGate({
        ipoId: mockIpo.id,
        userId: 'user-123',
      });

      expect(res.createdCount).toBe(1);
    });

    it('I. Suppresses notification creation when quality gate is PASS or PASS_WITH_WARNINGS', async () => {
      mockQualityGateService.evaluateQualityGate.mockResolvedValue({
        ipoId: mockIpo.id,
        status: 'PASS',
        blockers: [],
        warnings: [],
      });

      const res = await service.processQualityGate({
        ipoId: mockIpo.id,
        userId: 'user-123',
      });

      expect(res.createdCount).toBe(0);
      expect(mockRepository.createNotification).not.toHaveBeenCalled();
    });

    it('J. Suppresses notification when repository returns null (disabled preference)', async () => {
      const openEvent = {
        id: 'event-open-1',
        ipoId: mockIpo.id,
        eventType: 'OPEN',
        eventDate: new Date(),
        ipo: mockIpo,
      };

      mockPrismaService.ipoLifecycleEvent.findMany.mockResolvedValue([openEvent]);
      mockRepository.createNotification.mockResolvedValue(null); // Disabled preference

      const res = await service.processLifecycleEvents({ userId: 'user-123' });
      expect(res.createdCount).toBe(0);
      expect(res.suppressedCount).toBe(1);
    });
  });

  describe('L, M, N, O, P, Q, R. Allotment Result Triggers', () => {
    const mockItem = {
      id: 'job-item-1',
      jobId: 'job-1',
      status: AllotmentResultStatus.ALLOTTED,
      sharesApplied: 100,
      sharesAllotted: 100,
      maskedId: 'ABCDE****F',
      job: {
        id: 'job-1',
        userId: 'user-123',
        ipo: mockIpo,
      },
    };

    it('L. Orchestrates definitive ALLOTTED status for job owner user', async () => {
      mockPrismaService.allotmentCheckJobItem.findUnique.mockResolvedValue(mockItem);
      mockRepository.createNotification.mockResolvedValue({ id: 'notif-allot' });

      const res = await service.processAllotmentObservation('job-item-1');

      expect(res.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-123',
          type: NotificationType.ALLOTTED_RESULT_AVAILABLE,
          deduplicationKey: `allotment_result:${mockIpo.id}:job-item-1`,
        }),
      );
    });

    it('M. Orchestrates PARTIALLY_ALLOTTED status', async () => {
      const partialItem = {
        ...mockItem,
        status: AllotmentResultStatus.PARTIALLY_ALLOTTED,
        sharesAllotted: 50,
      };
      mockPrismaService.allotmentCheckJobItem.findUnique.mockResolvedValue(partialItem);
      mockRepository.createNotification.mockResolvedValue({ id: 'notif-partial' });

      const res = await service.processAllotmentObservation('job-item-1');

      expect(res.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          title: expect.stringContaining('Partially Allotted'),
        }),
      );
    });

    it('N. Orchestrates NOT_ALLOTTED status', async () => {
      const notAllottedItem = {
        ...mockItem,
        status: AllotmentResultStatus.NOT_ALLOTTED,
        sharesAllotted: 0,
      };
      mockPrismaService.allotmentCheckJobItem.findUnique.mockResolvedValue(notAllottedItem);

      const res = await service.processAllotmentObservation('job-item-1');

      // Requirement 9: Suppress "No Allotment" notifications
      expect(res.createdCount).toBe(0);
      expect(mockRepository.createNotification).not.toHaveBeenCalled();
    });

    it('O, P. Excludes UNKNOWN and FAILED/transient statuses', async () => {
      const unknownItem = {
        ...mockItem,
        status: AllotmentResultStatus.UNKNOWN,
      };
      mockPrismaService.allotmentCheckJobItem.findUnique.mockResolvedValue(unknownItem);

      const res = await service.processAllotmentObservation('job-item-1');
      expect(res.createdCount).toBe(0);
      expect(mockRepository.createNotification).not.toHaveBeenCalled();
    });

    it('R. User isolation: skips notification when job has no associated userId', async () => {
      const anonItem = {
        ...mockItem,
        job: { ...mockItem.job, userId: null },
      };
      mockPrismaService.allotmentCheckJobItem.findUnique.mockResolvedValue(anonItem);

      const res = await service.processAllotmentObservation('job-item-1');

      expect(res.createdCount).toBe(0);
      expect(mockRepository.createNotification).not.toHaveBeenCalled();
    });

    it('S1. processAllotmentJob emits AT MOST 1 summary notification when 29 PANs include >=1 allotment (never per-PAN or NOT_ALLOTTED)', async () => {
      const items = [
        ...Array.from({ length: 26 }, (_, idx) => ({
          id: `item-loss-${idx}`,
          jobId: 'job-29',
          status: AllotmentResultStatus.NOT_ALLOTTED,
          sharesApplied: 100,
          sharesAllotted: 0,
          maskedId: `LOSS${idx}****A`,
        })),
        {
          id: 'item-win-1',
          jobId: 'job-29',
          status: AllotmentResultStatus.ALLOTTED,
          sharesApplied: 100,
          sharesAllotted: 100,
          maskedId: 'WIN01****A',
        },
        {
          id: 'item-win-2',
          jobId: 'job-29',
          status: AllotmentResultStatus.PARTIALLY_ALLOTTED,
          sharesApplied: 100,
          sharesAllotted: 50,
          maskedId: 'WIN02****B',
        },
        {
          id: 'item-win-3',
          jobId: 'job-29',
          status: AllotmentResultStatus.ALLOTTED,
          sharesApplied: 100,
          sharesAllotted: 100,
          maskedId: 'WIN03****C',
        },
      ];

      mockPrismaService.allotmentCheckJob.findUnique.mockResolvedValue({
        id: 'job-29',
        userId: 'user-123',
        ipoId: mockIpo.id,
        ipo: mockIpo,
        items,
      });
      mockRepository.createNotification.mockResolvedValue({ id: 'notif-summary-1' });

      const res = await service.processAllotmentJob('job-29');

      expect(res.evaluatedCount).toBe(29);
      expect(res.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledTimes(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-123',
          type: NotificationType.ALLOTTED_RESULT_AVAILABLE,
          deduplicationKey: `allotment_result:${mockIpo.id}`,
          message: expect.stringContaining('3 accounts'),
        }),
      );
    });

    it('S2. processAllotmentJob emits 0 notifications when all 29 PANs are NOT_ALLOTTED', async () => {
      const items = Array.from({ length: 29 }, (_, idx) => ({
        id: `item-loss-${idx}`,
        jobId: 'job-all-loss',
        status: AllotmentResultStatus.NOT_ALLOTTED,
        sharesApplied: 100,
        sharesAllotted: 0,
        maskedId: `LOSS${idx}****A`,
      }));

      mockPrismaService.allotmentCheckJob.findUnique.mockResolvedValue({
        id: 'job-all-loss',
        userId: 'user-123',
        ipoId: mockIpo.id,
        ipo: mockIpo,
        items,
      });

      const res = await service.processAllotmentJob('job-all-loss');

      expect(res.evaluatedCount).toBe(29);
      expect(res.createdCount).toBe(0);
      expect(mockRepository.createNotification).not.toHaveBeenCalled();
    });

    it('S3. processAllotmentOutEvent excludes auto-checked Pro users with saved PANs while notifying Free users', async () => {
      (mockPrismaService as any).ipoInvestment = { findMany: jest.fn().mockResolvedValue([]) };
      (mockPrismaService as any).allotmentCheckLog = { findMany: jest.fn().mockResolvedValue([]) };
      mockPrismaService.ipo.findUnique.mockResolvedValue({
        ...mockIpo,
        status: 'ALLOTMENT_COMPLETED',
        allotmentResultAvailableAt: new Date(),
      });
      mockPrismaService.allotmentCheckJob.findMany.mockResolvedValue([
        { userId: 'pro-user-1' },
        { userId: 'free-user-1' },
      ]);
      (mockPrismaService as any).userEntitlement = {
        findMany: jest.fn().mockResolvedValue([{ userId: 'pro-user-1' }]),
      };
      mockPrismaService.userSavedPan.findMany.mockResolvedValue([
        { userId: 'pro-user-1' },
      ]);
      mockRepository.createNotification.mockResolvedValue({ id: 'notif-free-only' });

      const res = await service.processAllotmentOutEvent(mockIpo.id, {
        excludeAutoCheckedProUsers: true,
      });

      expect(res.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledTimes(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'free-user-1',
          title: 'IPO Allotment Out',
        }),
      );
    });

    it('S4. processAllotmentJob falls back to 1 IPO Allotment Out prompt if job failed due to CAPTCHA_REQUIRED', async () => {
      mockPrismaService.allotmentCheckJob.findUnique.mockResolvedValue({
        id: 'job-captcha-1',
        userId: 'pro-user-1',
        ipoId: mockIpo.id,
        ipo: mockIpo,
        items: [
          {
            id: 'item-captcha-1',
            jobId: 'job-captcha-1',
            status: AllotmentResultStatus.CAPTCHA_REQUIRED,
            maskedId: 'ABCDE****F',
          },
        ],
      });
      mockRepository.createNotification.mockResolvedValue({ id: 'notif-captcha-fallback' });

      const res = await service.processAllotmentJob('job-captcha-1');

      expect(res.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'pro-user-1',
          title: 'IPO Allotment Out',
          deduplicationKey: `ipo_allotment_out:${mockIpo.id}`,
        }),
      );
    });

    it('S5. processIpoNewAnnouncementEvent & processIpoClosingTodayEvent notify active push token users too', async () => {
      mockPrismaService.ipo.findUnique.mockResolvedValue({
        ...mockIpo,
        publicationStatus: 'PUBLISHED',
      });
      (mockPrismaService as any).userPushToken = {
        findMany: jest.fn().mockResolvedValue([{ userId: 'push-only-user-1' }]),
      };
      mockPrismaService.userSavedPan.findMany.mockResolvedValue([]);
      mockPrismaService.allotmentCheckJob.findMany.mockResolvedValue([]);
      mockRepository.createNotification.mockResolvedValue({ id: 'notif-lifecycle-1' });

      const resNew = await service.processIpoNewAnnouncementEvent(mockIpo.id, '2026-12-10');
      expect(resNew.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'push-only-user-1',
          title: `New IPO: ${mockIpo.company.displayName}`,
          deduplicationKey: `new_ipo_published:${mockIpo.id}`,
        }),
      );

      const resClose = await service.processIpoClosingTodayEvent(mockIpo.id, '2026-12-12');
      expect(resClose.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'push-only-user-1',
          title: `Last Day: ${mockIpo.company.displayName}`,
          deduplicationKey: `ipo_closing_today:${mockIpo.id}:2026-12-12`,
        }),
      );
    });
    it('S6. processAllotmentJob falls back to IPO Allotment Out for transient/upstream failures when 0 PANs won', async () => {
      mockPrismaService.allotmentCheckJob.findUnique.mockResolvedValue({
        id: 'job-transient-fail',
        userId: 'pro-user-2',
        ipoId: mockIpo.id,
        ipo: mockIpo,
        items: [
          {
            id: 'item-src-err',
            jobId: 'job-transient-fail',
            status: AllotmentResultStatus.SOURCE_UNAVAILABLE,
            maskedId: 'ABCDE****F',
          },
        ],
      });
      mockRepository.createNotification.mockResolvedValue({ id: 'notif-transient-fallback' });

      const res = await service.processAllotmentJob('job-transient-fail');

      expect(res.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'pro-user-2',
          title: 'IPO Allotment Out',
          deduplicationKey: `ipo_allotment_out:${mockIpo.id}`,
        }),
      );
    });

    it('S7. processAllotmentOutEvent includes synced userIpoApplication Free applicants while excluding Pro users', async () => {
      (mockPrismaService as any).ipoInvestment = { findMany: jest.fn().mockResolvedValue([]) };
      (mockPrismaService as any).allotmentCheckLog = { findMany: jest.fn().mockResolvedValue([]) };
      (mockPrismaService as any).userIpoApplication = {
        findMany: jest.fn().mockResolvedValue([
          { userId: 'free-applicant-1' },
          { userId: 'pro-applicant-1' },
        ]),
      };
      mockPrismaService.ipo.findUnique.mockResolvedValue({
        ...mockIpo,
        status: 'ALLOTMENT_COMPLETED',
        allotmentResultAvailableAt: new Date(),
      });
      mockPrismaService.allotmentCheckJob.findMany.mockResolvedValue([]);
      (mockPrismaService as any).userEntitlement = {
        findMany: jest.fn().mockResolvedValue([{ userId: 'pro-applicant-1' }]),
      };
      mockPrismaService.userSavedPan.findMany.mockResolvedValue([
        { userId: 'pro-applicant-1' },
      ]);
      mockRepository.createNotification.mockResolvedValue({ id: 'notif-free-app' });

      const res = await service.processAllotmentOutEvent(mockIpo.id, {
        excludeAutoCheckedProUsers: true,
      });

      expect(res.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledTimes(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'free-applicant-1',
          title: 'IPO Allotment Out',
        }),
      );
    });

    it('S8. processAllotmentOutEvent suppresses Allotment Out if user already has Allotment Out or Allotment Result notification for IPO', async () => {
      (mockPrismaService as any).ipoInvestment = { findMany: jest.fn().mockResolvedValue([]) };
      (mockPrismaService as any).allotmentCheckLog = { findMany: jest.fn().mockResolvedValue([]) };
      (mockPrismaService as any).userIpoApplication = {
        findMany: jest.fn().mockResolvedValue([
          { userId: 'already-notified-user' },
          { userId: 'fresh-free-user' },
        ]),
      };
      mockPrismaService.ipo.findUnique.mockResolvedValue({
        ...mockIpo,
        status: 'ALLOTMENT_COMPLETED',
        allotmentResultAvailableAt: new Date(),
      });
      mockPrismaService.allotmentCheckJob.findMany.mockResolvedValue([]);
      (mockPrismaService as any).userEntitlement = {
        findMany: jest.fn().mockResolvedValue([]),
      };
      mockPrismaService.userSavedPan.findMany.mockResolvedValue([]);
      (mockPrismaService as any).notification = {
        findMany: jest.fn().mockResolvedValue([{ userId: 'already-notified-user' }]),
        findFirst: jest.fn().mockResolvedValue(null),
      };
      mockRepository.createNotification.mockResolvedValue({ id: 'notif-fresh-free' });

      const res = await service.processAllotmentOutEvent(mockIpo.id, {
        excludeAutoCheckedProUsers: true,
      });

      expect(res.createdCount).toBe(1);
      expect(res.suppressedCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledTimes(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'fresh-free-user' }),
      );
    });

    it('S9. processAllotmentJob suppresses fallback Allotment Out if user already received allotment result notification for that IPO', async () => {
      mockPrismaService.allotmentCheckJob.findUnique.mockResolvedValue({
        id: 'job-fallback-after-result',
        userId: 'pro-user-1',
        ipoId: mockIpo.id,
        ipo: mockIpo,
        items: [
          {
            id: 'item-captcha-2',
            jobId: 'job-fallback-after-result',
            status: AllotmentResultStatus.CAPTCHA_REQUIRED,
            maskedId: 'ABCDE****F',
          },
        ],
      });
      (mockPrismaService as any).notification = {
        findFirst: jest.fn().mockResolvedValue({ id: 'existing-result-notif' }),
      };

      const res = await service.processAllotmentJob('job-fallback-after-result');

      expect(res.createdCount).toBe(0);
      expect(res.suppressedCount).toBe(1);
      expect(mockRepository.createNotification).not.toHaveBeenCalled();
    });

    it('S10. processIpoListingTodayEvent notifies active users with IPO Listing Today payload', async () => {
      mockPrismaService.ipo.findUnique.mockResolvedValue({
        ...mockIpo,
        publicationStatus: 'PUBLISHED',
      });
      (mockPrismaService as any).userPushToken = {
        findMany: jest.fn().mockResolvedValue([{ userId: 'push-user-1' }]),
      };
      mockPrismaService.userSavedPan.findMany.mockResolvedValue([]);
      mockPrismaService.allotmentCheckJob.findMany.mockResolvedValue([]);
      mockRepository.createNotification.mockResolvedValue({ id: 'notif-list-today' });

      const res = await service.processIpoListingTodayEvent(mockIpo.id, '2026-12-15');
      expect(res.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'push-user-1',
          title: `${mockIpo.company.displayName} Lists Today`,
          deduplicationKey: `ipo_listing_today:${mockIpo.id}:2026-12-15`,
        }),
      );
    });

    it('S11. processIpoListedPriceEvent notifies active users with listing price and % gain', async () => {
      mockPrismaService.ipo.findUnique.mockResolvedValue({
        ...mockIpo,
        publicationStatus: 'PUBLISHED',
      });
      (mockPrismaService as any).userPushToken = {
        findMany: jest.fn().mockResolvedValue([{ userId: 'push-user-1' }]),
      };
      mockPrismaService.userSavedPan.findMany.mockResolvedValue([]);
      mockPrismaService.allotmentCheckJob.findMany.mockResolvedValue([]);
      mockRepository.createNotification.mockResolvedValue({ id: 'notif-listed-price' });

      const res = await service.processIpoListedPriceEvent(mockIpo.id, 625, 25);
      expect(res.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'push-user-1',
          title: `${mockIpo.company.displayName} Listed at ₹625`,
          message: expect.stringContaining('+25%'),
          deduplicationKey: `ipo_listed_price:${mockIpo.id}`,
        }),
      );
    });

    it('S12. processIpoAllotmentExpectedTodayEvent notifies while ALLOTMENT_PENDING and skips once ALLOTMENT_COMPLETED', async () => {
      mockPrismaService.ipo.findUnique.mockResolvedValue({
        ...mockIpo,
        status: 'ALLOTMENT_PENDING',
        allotmentResultAvailableAt: null,
        publicationStatus: 'PUBLISHED',
      });
      (mockPrismaService as any).userPushToken = {
        findMany: jest.fn().mockResolvedValue([{ userId: 'push-user-1' }]),
      };
      mockPrismaService.userSavedPan.findMany.mockResolvedValue([]);
      mockPrismaService.allotmentCheckJob.findMany.mockResolvedValue([]);
      mockRepository.createNotification.mockResolvedValue({ id: 'notif-allot-exp' });

      const res = await service.processIpoAllotmentExpectedTodayEvent(
        mockIpo.id,
        '2026-12-09',
      );
      expect(res.createdCount).toBe(1);
      expect(mockRepository.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'push-user-1',
          title: `${mockIpo.company.displayName} Allotment Expected Today`,
          deduplicationKey: `ipo_allotment_expected:${mockIpo.id}:2026-12-09`,
        }),
      );

      jest.clearAllMocks();
      mockPrismaService.ipo.findUnique.mockResolvedValue({
        ...mockIpo,
        status: 'ALLOTMENT_COMPLETED',
        allotmentResultAvailableAt: new Date(),
        publicationStatus: 'PUBLISHED',
      });
      const resCompleted = await service.processIpoAllotmentExpectedTodayEvent(
        mockIpo.id,
        '2026-12-09',
      );
      expect(resCompleted.createdCount).toBe(0);
      expect(mockRepository.createNotification).not.toHaveBeenCalled();
    });
  });

  describe('T. Failure Isolation', () => {
    it('catches and isolates unexpected DB errors during notification processing without throwing', async () => {
      mockPrismaService.ipoLifecycleEvent.findMany.mockRejectedValue(
        new Error('Unexpected DB Connection Failure'),
      );

      // Should log error and return 0 count without throwing an exception
      const res = await service.processLifecycleEvents({ ipoId: mockIpo.id });
      expect(res.createdCount).toBe(0);
      expect(res.evaluatedCount).toBe(0);
    });
  });
});
