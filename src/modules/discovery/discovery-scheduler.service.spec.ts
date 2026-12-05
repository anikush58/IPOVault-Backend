import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { DiscoverySchedulerService } from './discovery-scheduler.service';
import { NseDiscoveryFlow } from './nse-discovery.flow';
import { SebiDiscoveryFlow } from './adapters/sebi/sebi-discovery.flow';

describe('DiscoverySchedulerService', () => {
  let service: DiscoverySchedulerService;
  let configService: jest.Mocked<ConfigService>;
  let nseFlow: jest.Mocked<NseDiscoveryFlow>;
  let sebiFlow: jest.Mocked<SebiDiscoveryFlow>;

  beforeEach(async () => {
    configService = {
      get: jest.fn(),
    } as unknown as jest.Mocked<ConfigService>;

    nseFlow = {
      ingestLive: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<NseDiscoveryFlow>;

    sebiFlow = {
      run: jest.fn().mockResolvedValue({
        totalDiscovered: 0,
        duplicateCount: 0,
        createdRecordsCount: 0,
        downloadedDocumentsCount: 0,
        skippedDocumentsCount: 0,
        failedDownloadsCount: 0,
        canonicalCreatedCount: 0,
        canonicalMatchedCount: 0,
      }),
    } as unknown as jest.Mocked<SebiDiscoveryFlow>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DiscoverySchedulerService,
        { provide: ConfigService, useValue: configService },
        { provide: NseDiscoveryFlow, useValue: nseFlow },
        { provide: SebiDiscoveryFlow, useValue: sebiFlow },
      ],
    }).compile();

    service = module.get<DiscoverySchedulerService>(DiscoverySchedulerService);
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('1. should report DISABLED status when scheduler is disabled', () => {
    configService.get.mockImplementation((key: string) => {
      if (key === 'DISCOVERY_SCHEDULER_ENABLED') return false;
      return undefined;
    });

    const health = service.getHealth();

    expect(health.enabled).toBe(false);
    expect(health.status).toBe('DISABLED');
  });

  it('2. stays DISABLED even when DISCOVERY_SCHEDULER_ENABLED=true so only IPO Guru API ingests IPO data', async () => {
    configService.get.mockImplementation((key: string) => {
      if (key === 'DISCOVERY_SCHEDULER_ENABLED') return true;
      if (key === 'DISCOVERY_SCHEDULER_INTERVAL_MS') return 3600000;
      return undefined;
    });

    service.onModuleInit();
    const tickResult = await service.tick();
    const health = service.getHealth();

    expect(tickResult.status).toBe('DISABLED');
    expect(health.enabled).toBe(false);
    expect(health.status).toBe('DISABLED');
    expect(health.lastCycle).toBeNull();
    expect(nseFlow.ingestLive).not.toHaveBeenCalled();
    expect(sebiFlow.run).not.toHaveBeenCalled();
  });

  it('3. computes stale threshold safely from configured interval without starting timers on destroy', () => {
    configService.get.mockImplementation((key: string) => {
      if (key === 'DISCOVERY_SCHEDULER_ENABLED') return true;
      if (key === 'DISCOVERY_SCHEDULER_INTERVAL_MS') return 3600000;
      return undefined;
    });

    const health = service.getHealth();

    expect(health.intervalMs).toBe(3600000);
    expect(health.staleThresholdMs).toBe(5400000);
    expect(() => service.onModuleDestroy()).not.toThrow();
  });
});
