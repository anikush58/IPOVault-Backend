import { Test, TestingModule } from '@nestjs/testing';
import { ConsoleService } from './console.service';
import { PrismaService } from '../../database/prisma.service';
import { NotificationDeliveryOperationsService } from '../notifications/notification-delivery-operations.service';

describe('ConsoleService', () => {
  let service: ConsoleService;
  let prisma: Record<string, jest.Mock | Record<string, jest.Mock>>;
  let notificationOpsService: Record<string, jest.Mock>;

  beforeEach(async () => {
    prisma = {
      ipo: {
        count: jest.fn().mockResolvedValue(10),
        groupBy: jest.fn().mockImplementation(({ by }) => {
          if (by.includes('status')) {
            return Promise.resolve([
              { status: 'OPEN', _count: { id: 2 } },
              { status: 'UPCOMING', _count: { id: 3 } },
              { status: 'CLOSED', _count: { id: 5 } },
            ]);
          }
          if (by.includes('marketSegment')) {
            return Promise.resolve([
              { marketSegment: 'MAINBOARD', _count: { id: 8 } },
              { marketSegment: 'SME', _count: { id: 2 } },
            ]);
          }
          if (by.includes('exchange')) {
            return Promise.resolve([
              { exchange: 'NSE', _count: { id: 6 } },
              { exchange: 'BSE', _count: { id: 4 } },
            ]);
          }
          return Promise.resolve([]);
        }),
      },
      allotmentCheckJob: {
        groupBy: jest
          .fn()
          .mockResolvedValue([{ status: 'COMPLETED', _count: { id: 5 } }]),
      },
      allotmentCheckJobItem: {
        groupBy: jest
          .fn()
          .mockResolvedValue([{ status: 'ALLOTTED', _count: { id: 12 } }]),
      },
    };

    notificationOpsService = {
      getDeliveryOperationsSummary: jest.fn().mockResolvedValue({
        totalDeliveries: 50,
        deliveredCount: 48,
        failedCount: 2,
        pendingCount: 0,
        processingCount: 0,
        deliverySuccessRatePercentage: 96,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConsoleService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: NotificationDeliveryOperationsService,
          useValue: notificationOpsService,
        },
      ],
    }).compile();

    service = module.get<ConsoleService>(ConsoleService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return aggregated dashboard metrics', async () => {
    const res = await service.getDashboardSummary();
    expect(res).toBeDefined();
    expect(res.ipoCounts.total).toBe(10);
    expect(res.notifications.deliveredCount).toBe(48);
    expect(res.allotment.completedJobs).toBe(5);
  });

  it('should return aggregate allotment ops stats without exposing PAN', async () => {
    const res = await service.getAllotmentOpsSummary();
    expect(res.completedJobs).toBe(5);
    expect(res.positiveAllotments).toBe(12);
    const jsonStr = JSON.stringify(res);
    expect(jsonStr).not.toContain('pan');
    expect(jsonStr).not.toContain('identifierHash');
  });
});
