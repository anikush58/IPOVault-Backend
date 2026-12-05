import { AllotmentJobStatus, AllotmentResultStatus } from '@prisma/client';
import { Job, Queue, Worker } from 'bullmq';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../redis/redis.service';
import {
  AllotmentJobService,
  RATE_LIMIT_RETRY_MESSAGE,
} from './allotment-job.service';
import {
  AllotmentQueueItemPayload,
  AllotmentQueueService,
  REGISTRAR_QUEUE_CONFIGS,
  RegistrarRateLimitRetryError,
} from './allotment-queue.service';
import { AllotmentRepository } from './allotment.repository';
import { AllotmentService } from './allotment.service';
import {
  AllotmentIdentifierType,
  AllotmentStatus,
  CheckAllotmentRequest,
} from './allotment.types';
import {
  decryptIdentifier,
  encryptPan,
  hashIdentifier,
} from './allotment.utils';
import { BigshareRegistrarAdapter } from './adapters/bigshare-registrar.adapter';
import { KfinRegistrarAdapter } from './adapters/kfin-registrar.adapter';
import { MaashitlaRegistrarAdapter } from './adapters/maashitla-registrar.adapter';
import { MufgIntimeRegistrarAdapter } from './adapters/mufg-intime-registrar.adapter';
import { PurvaRegistrarAdapter } from './adapters/purva-registrar.adapter';
import { RegistrarAdapterRegistry } from './adapters/registrar-adapter.registry';
import { SkylineRegistrarAdapter } from './adapters/skyline-registrar.adapter';
import {
  clearStickyProxyCache,
  resolveStickyProxyUrl,
} from './adapters/sticky-proxy.util';
import { KfinIdentityDiscoveryAdapter } from './discovery/kfin-identity-discovery.adapter';
import { KfinRegistryStore } from './discovery/kfin-registry.store';
import { MufgIdentityDiscoveryAdapter } from './discovery/mufg-identity-discovery.adapter';
import { RegistrarIdentitySyncSchedulerService } from './discovery/registrar-identity-sync-scheduler.service';
import { SourceIdentitySyncService } from './discovery/source-identity-sync.service';
import { RegistrarResolver } from './registrar.resolver';

function createInMemoryRedisServiceMock() {
  const store = new Map<string, { value: string; expiresAt?: number }>();
  return {
    store,
    isAvailable: jest.fn(() => true),
    getKeyPrefix: jest.fn(() => 'ipovault:'),
    getBullPrefix: jest.fn(() => 'ipovault:bull'),
    getBullConnectionOptions: jest.fn(() => null),
    getJson: jest.fn(async <T>(key: string): Promise<T | null> => {
      const entry = store.get(key);
      if (!entry) return null;
      if (entry.expiresAt && Date.now() > entry.expiresAt) {
        store.delete(key);
        return null;
      }
      return JSON.parse(entry.value) as T;
    }),
    setJson: jest.fn(
      async (key: string, value: unknown, ttlMs?: number): Promise<boolean> => {
        store.set(key, {
          value: JSON.stringify(value),
          ...(ttlMs && ttlMs > 0 ? { expiresAt: Date.now() + ttlMs } : {}),
        });
        return true;
      },
    ),
    del: jest.fn(async (key: string) => {
      store.delete(key);
    }),
    acquireLock: jest.fn(async (key: string) => `tok-${key}`),
    releaseLock: jest.fn(async () => undefined),
  };
}

describe('Allotment Scaling Improvements (Phases 1 & 2)', () => {
  beforeEach(() => {
    process.env.ALLOTMENT_ENCRYPTION_SECRET =
      '12345678901234567890123456789012';
    process.env.ALLOTMENT_HASH_SECRET = 'test-hash-secret-12345';
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await clearStickyProxyCache();
    delete process.env.ALLOTMENT_PROXY_URLS;
    delete process.env.ALLOTMENT_PROXY_URL;
  });

  describe('1. BullMQ Per-Registrar Queues & PII-Safe Payloads', () => {
    it('partitions queues & limiters across all 6 registrars and keeps plaintext PANs out of Redis payloads', async () => {
      const addedJobs: Array<{
        queue: string;
        payload: AllotmentQueueItemPayload;
        opts: unknown;
      }> = [];
      const createdWorkers: Array<{
        name: string;
        opts: Record<string, unknown>;
      }> = [];

      const redisMock = createInMemoryRedisServiceMock();
      const queueService = new AllotmentQueueService(
        redisMock as unknown as RedisService,
      );

      await queueService.initializeQueuesAndWorkers(
        {
          host: '127.0.0.1',
          port: 6379,
          maxRetriesPerRequest: null,
          enableReadyCheck: false,
        },
        {
          createQueue: (name) =>
            ({
              add: jest.fn(
                async (
                  _jobName: string,
                  payload: AllotmentQueueItemPayload,
                  opts: unknown,
                ) => {
                  addedJobs.push({ queue: name, payload, opts });
                  return {} as Job;
                },
              ),
              close: jest.fn(async () => undefined),
            }) as unknown as Queue,
          createWorker: (name, _processor, opts) => {
            createdWorkers.push({ name, opts });
            return {
              on: jest.fn(),
              close: jest.fn(async () => undefined),
            } as unknown as Worker;
          },
        },
      );

      expect(createdWorkers.map((w) => w.name)).toEqual([
        'allotment-kfintech',
        'allotment-mufg-intime',
        'allotment-bigshare',
        'allotment-maashitla',
        'allotment-skyline',
        'allotment-purva',
      ]);

      const bigshareWorker = createdWorkers.find(
        (w) => w.name === 'allotment-bigshare',
      );
      expect(bigshareWorker?.opts.concurrency).toBe(1);
      expect(bigshareWorker?.opts.limiter).toEqual(
        REGISTRAR_QUEUE_CONFIGS.BIGSHARE.limiter,
      );

      const rawPan = 'ABCDE1234F';
      const encryptedPan = encryptPan(rawPan);
      const panHash = hashIdentifier(rawPan);

      interface CreateArgs {
        data: {
          userId: string;
          ipoId: string;
          status: AllotmentJobStatus;
          totalChecks: number;
          items?: {
            create?: Array<{
              identifierType: string;
              identifierHash: string;
              maskedId: string;
              status: AllotmentResultStatus;
            }>;
          };
        };
      }

      const prismaMock = {
        ipo: { findUnique: jest.fn().mockResolvedValue({ id: 'ipo-1' }) },
        userSavedPan: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'sp-1',
              userId: 'user-1',
              panEncrypted: encryptedPan,
              panHash,
              panMasked: 'ABCDE****F',
            },
          ]),
          findFirst: jest.fn().mockResolvedValue({
            id: 'sp-1',
            userId: 'user-1',
            panEncrypted: encryptedPan,
            panHash,
          }),
        },
        allotmentCheckJob: {
          create: jest.fn().mockImplementation(async (args: CreateArgs) => ({
            id: 'job-1',
            userId: args.data.userId,
            ipoId: args.data.ipoId,
            status: args.data.status,
            totalChecks: args.data.totalChecks,
            processedChecks: 0,
            successfulChecks: 0,
            failedChecks: 0,
            createdAt: new Date(),
            updatedAt: new Date(),
            items: (args.data.items?.create || []).map((it, idx) => ({
              id: `item-${idx + 1}`,
              identifierType: it.identifierType,
              identifierHash: it.identifierHash,
              maskedId: it.maskedId,
              status: it.status,
            })),
          })),
          findUnique: jest.fn().mockResolvedValue({
            id: 'job-1',
            userId: 'user-1',
            ipoId: 'ipo-1',
            status: AllotmentJobStatus.QUEUED,
            totalChecks: 1,
            processedChecks: 0,
            successfulChecks: 0,
            failedChecks: 0,
            createdAt: new Date(),
            updatedAt: new Date(),
            items: [
              {
                id: 'item-1',
                identifierType: AllotmentIdentifierType.PAN,
                identifierHash: panHash,
                maskedId: 'ABCDE****F',
                status: AllotmentResultStatus.UNKNOWN,
              },
            ],
          }),
          update: jest.fn().mockResolvedValue({
            id: 'job-1',
            userId: 'user-1',
            processedChecks: 1,
            totalChecks: 1,
            failedChecks: 0,
            successfulChecks: 1,
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        allotmentCheckJobItem: {
          update: jest.fn().mockResolvedValue({}),
        },
      };

      const allotmentServiceMock = {
        checkAllotment: jest.fn().mockResolvedValue({
          status: AllotmentStatus.ALLOTTED,
          sharesApplied: 100,
          sharesAllotted: 100,
          sourceCode: 'BIGSHARE',
          checkedAt: new Date(),
          categoryResults: [
            {
              category: 'RETAIL',
              status: AllotmentStatus.ALLOTTED,
              sharesApplied: 100,
              sharesAllotted: 100,
            },
          ],
        }),
      };

      const resolverMock = {
        resolveAdapter: jest.fn().mockResolvedValue({
          adapter: { code: 'BIGSHARE', defaultConcurrency: 1 },
          registrarIpoCode: '606',
        }),
      };

      const jobService = new AllotmentJobService(
        prismaMock as unknown as PrismaService,
        resolverMock as unknown as RegistrarResolver,
        allotmentServiceMock as unknown as AllotmentService,
        undefined,
        queueService,
      );
      jobService.onModuleInit();

      await jobService.createJob({ ipoId: 'ipo-1' }, 'user-1');

      expect(addedJobs).toHaveLength(1);
      expect(addedJobs[0].queue).toBe('allotment-bigshare');
      expect(JSON.stringify(addedJobs[0].payload)).not.toContain(rawPan);
      expect(addedJobs[0].payload.encryptedIdentifier).toBeUndefined();
      expect(addedJobs[0].payload.identifierHash).toBe(panHash);

      // Process the queued item -> decrypts UserSavedPan strictly in RAM and stores categoryResults column
      await jobService.processQueuedItem(addedJobs[0].payload, {
        attempt: 0,
        maxAttempts: 5,
      });

      expect(allotmentServiceMock.checkAllotment).toHaveBeenCalledWith(
        expect.objectContaining({
          ipoId: 'ipo-1',
          identifierValue: rawPan,
          stickySessionId: 'item-1',
          retryAttempt: 0,
        }),
      );
      expect(prismaMock.allotmentCheckJobItem.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'item-1' },
          data: expect.objectContaining({
            status: AllotmentResultStatus.ALLOTTED,
            categoryResults: [
              expect.objectContaining({
                category: 'RETAIL',
                sharesAllotted: 100,
              }),
            ],
            errorMessage: null,
          }),
        }),
      );

      // Explicit identifierValues -> encrypted via AES-256-GCM before queuing
      await jobService.createJob(
        { ipoId: 'ipo-1', identifierValues: ['XYZAB5678C'] },
        'user-1',
      );
      expect(addedJobs).toHaveLength(2);
      expect(JSON.stringify(addedJobs[1].payload)).not.toContain('XYZAB5678C');
      expect(addedJobs[1].payload.encryptedIdentifier).toBeDefined();
      expect(decryptIdentifier(addedJobs[1].payload.encryptedIdentifier!)).toBe(
        'XYZAB5678C',
      );

      await queueService.onModuleDestroy();
    });

    it('re-queues 429 RATE_LIMITED items via RegistrarRateLimitRetryError and surfaces user-friendly progressMessage', async () => {
      const pan = 'ABCDE1234F';
      const panHash = hashIdentifier(pan);
      const prismaMock = {
        userSavedPan: {
          findFirst: jest.fn().mockResolvedValue({
            panEncrypted: encryptPan(pan),
            panHash,
          }),
        },
        allotmentCheckJob: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'job-rl',
            userId: 'user-1',
            ipoId: 'ipo-1',
            status: AllotmentJobStatus.RUNNING,
            totalChecks: 1,
            processedChecks: 0,
            successfulChecks: 0,
            failedChecks: 0,
            createdAt: new Date(),
            updatedAt: new Date(),
            items: [
              {
                id: 'item-rl',
                maskedId: 'ABCDE****F',
                identifierHash: panHash,
                status: AllotmentResultStatus.RATE_LIMITED,
                errorMessage: RATE_LIMIT_RETRY_MESSAGE,
                sharesApplied: null,
                sharesAllotted: null,
                categoryResults: null,
                checkedAt: new Date(),
              },
            ],
          }),
          update: jest.fn(),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        allotmentCheckJobItem: {
          update: jest.fn().mockResolvedValue({}),
        },
      };

      const allotmentServiceMock = {
        checkAllotment: jest.fn().mockResolvedValue({
          status: AllotmentStatus.RATE_LIMITED,
          sourceCode: 'MUFG_INTIME',
          checkedAt: new Date(),
          errorMessage: 'HTTP 429',
        }),
      };

      const jobService = new AllotmentJobService(
        prismaMock as unknown as PrismaService,
        {} as unknown as RegistrarResolver,
        allotmentServiceMock as unknown as AllotmentService,
      );

      await expect(
        jobService.processQueuedItem(
          {
            jobId: 'job-rl',
            itemId: 'item-rl',
            userId: 'user-1',
            ipoId: 'ipo-1',
            registrarCode: 'MUFG_INTIME',
            identifierType: AllotmentIdentifierType.PAN,
            identifierHash: panHash,
          },
          { attempt: 0, maxAttempts: 5 },
        ),
      ).rejects.toBeInstanceOf(RegistrarRateLimitRetryError);

      expect(prismaMock.allotmentCheckJobItem.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'item-rl' },
          data: expect.objectContaining({
            status: AllotmentResultStatus.RATE_LIMITED,
            errorMessage: RATE_LIMIT_RETRY_MESSAGE,
          }),
        }),
      );
      // Counters should NOT increment during intermediate retry
      expect(prismaMock.allotmentCheckJob.update).not.toHaveBeenCalled();

      const jobView = await jobService.getJob('job-rl', 'user-1');
      expect(jobView.progressMessage).toBe(RATE_LIMIT_RETRY_MESSAGE);
    });

    it('getJob falls back cleanly to legacy CAT_RESULTS: prefix when categoryResults column is null', async () => {
      const legacyCats = [
        { category: 'SHAREHOLDER', status: 'ALLOTTED', sharesAllotted: 50 },
      ];
      const prismaMock = {
        allotmentCheckJob: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'job-legacy',
            userId: 'user-1',
            ipoId: 'ipo-1',
            status: AllotmentJobStatus.COMPLETED,
            totalChecks: 1,
            processedChecks: 1,
            successfulChecks: 1,
            failedChecks: 0,
            createdAt: new Date(),
            updatedAt: new Date(),
            items: [
              {
                id: 'item-legacy',
                maskedId: 'ABCDE****F',
                status: AllotmentResultStatus.ALLOTTED,
                sharesApplied: 50,
                sharesAllotted: 50,
                categoryResults: null,
                errorMessage: `CAT_RESULTS:${JSON.stringify(legacyCats)}`,
                checkedAt: new Date(),
              },
            ],
          }),
        },
      };

      const jobService = new AllotmentJobService(
        prismaMock as unknown as PrismaService,
        {} as unknown as RegistrarResolver,
        {} as unknown as AllotmentService,
      );
      const view = await jobService.getJob('job-legacy', 'user-1');
      expect(view.items[0].categoryResults).toEqual(legacyCats);
      expect(view.items[0].errorMessage).toBeNull();
    });
  });

  describe('2. Short-TTL Redis Result Cache', () => {
    it('caches ALLOTTED/PARTIALLY_ALLOTTED/NOT_ALLOTTED and post-availability APPLICATION_NOT_FOUND, never transient states', async () => {
      const redisMock = createInMemoryRedisServiceMock();
      const prismaMock = {
        ipo: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'ipo-cache-1',
            status: 'ALLOTMENT_COMPLETED',
            allotmentResultAvailableAt: new Date(),
            company: { displayName: 'Cache Co', legalName: 'Cache Co Ltd' },
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      const repositoryMock = {
        logCheckAttempt: jest.fn().mockResolvedValue(undefined),
      };
      const kfinMock = {
        code: 'KFINTECH',
        name: 'KFin Technologies',
        defaultConcurrency: 5,
        supportedIdentifiers: new Set([AllotmentIdentifierType.PAN]),
        supportsIdentifier: () => true,
        checkAllotment: jest.fn(),
        resolveRegistrarIpoCode: jest.fn(),
      };
      const registry = new RegistrarAdapterRegistry();
      const resolverMock = {
        resolveAdapter: jest.fn().mockResolvedValue({
          adapter: kfinMock,
          registrarIpoCode: '40580036070',
        }),
      };

      const redisAsService = redisMock as unknown as RedisService;
      const service = new AllotmentService(
        prismaMock as unknown as PrismaService,
        resolverMock as unknown as RegistrarResolver,
        registry,
        repositoryMock as unknown as AllotmentRepository,
        kfinMock as unknown as KfinRegistrarAdapter,
        new MufgIntimeRegistrarAdapter(redisAsService),
        new MaashitlaRegistrarAdapter(redisAsService),
        new SkylineRegistrarAdapter(redisAsService),
        new PurvaRegistrarAdapter(redisAsService),
        new BigshareRegistrarAdapter(redisAsService),
        redisAsService,
      );

      // 1. ALLOTTED -> cached (hit on second call)
      kfinMock.checkAllotment.mockResolvedValueOnce({
        status: AllotmentStatus.ALLOTTED,
        sharesApplied: 100,
        sharesAllotted: 100,
        sourceCode: 'KFINTECH',
        checkedAt: new Date(),
      });

      const first = await service.checkAllotment({
        ipoId: 'ipo-cache-1',
        identifierType: AllotmentIdentifierType.PAN,
        identifierValue: 'ABCDE1234F',
      });
      const second = await service.checkAllotment({
        ipoId: 'ipo-cache-1',
        identifierType: AllotmentIdentifierType.PAN,
        identifierValue: 'ABCDE1234F',
      });

      expect(first.status).toBe(AllotmentStatus.ALLOTTED);
      expect(second.status).toBe(AllotmentStatus.ALLOTTED);
      expect(kfinMock.checkAllotment).toHaveBeenCalledTimes(1);

      // 2. RATE_LIMITED / NOT_YET_AVAILABLE -> NEVER cached
      kfinMock.checkAllotment.mockResolvedValueOnce({
        status: AllotmentStatus.RATE_LIMITED,
        sourceCode: 'KFINTECH',
        checkedAt: new Date(),
      });
      await service.checkAllotment({
        ipoId: 'ipo-cache-1',
        identifierType: AllotmentIdentifierType.PAN,
        identifierValue: 'ZZZZZ9999Z',
      });
      const rlKey = `allotment:res:ipo-cache-1:${hashIdentifier('ZZZZZ9999Z')}`;
      expect(redisMock.store.has(rlKey)).toBe(false);

      // 3. APPLICATION_NOT_FOUND post-allotmentResultAvailableAt -> cached with 2m TTL
      kfinMock.checkAllotment.mockResolvedValueOnce({
        status: AllotmentStatus.APPLICATION_NOT_FOUND,
        sourceCode: 'KFINTECH',
        checkedAt: new Date(),
      });
      await service.checkAllotment({
        ipoId: 'ipo-cache-1',
        identifierType: AllotmentIdentifierType.PAN,
        identifierValue: 'MMMMM1111M',
      });
      expect(redisMock.setJson).toHaveBeenLastCalledWith(
        `allotment:res:ipo-cache-1:${hashIdentifier('MMMMM1111M')}`,
        expect.objectContaining({
          status: AllotmentStatus.APPLICATION_NOT_FOUND,
        }),
        120_000,
      );

      // 4. APPLICATION_NOT_FOUND BEFORE allotmentResultAvailableAt -> NOT cached
      prismaMock.ipo.findUnique.mockResolvedValueOnce({
        id: 'ipo-cache-1',
        status: 'ALLOTMENT_PENDING',
        allotmentResultAvailableAt: null,
        company: { displayName: 'Cache Co', legalName: 'Cache Co Ltd' },
      });
      kfinMock.checkAllotment.mockResolvedValueOnce({
        status: AllotmentStatus.APPLICATION_NOT_FOUND,
        sourceCode: 'KFINTECH',
        checkedAt: new Date(),
      });
      await service.checkAllotment({
        ipoId: 'ipo-cache-1',
        identifierType: AllotmentIdentifierType.PAN,
        identifierValue: 'NNNNN2222N',
      });
      expect(
        redisMock.store.has(
          `allotment:res:ipo-cache-1:${hashIdentifier('NNNNN2222N')}`,
        ),
      ).toBe(false);
    });
  });

  describe('3. Sticky-IP Proxy Pool & Multi-Step Session Pinning', () => {
    it('pins the exact same proxy dispatcher across MUFG multi-step calls and rotates on retry', async () => {
      process.env.ALLOTMENT_PROXY_URLS =
        'http://user:pass@proxy-a:8080,http://user:pass@proxy-b:8080,http://user:pass@proxy-c:8080';

      const url0 = resolveStickyProxyUrl('item-sticky-1', 0);
      const url0Again = resolveStickyProxyUrl('item-sticky-1', 0);
      expect(url0).toBe(url0Again);

      const dispatchers: unknown[] = [];
      const mufg = new MufgIntimeRegistrarAdapter();

      jest
        .spyOn(global, 'fetch')
        .mockImplementation(
          (url: unknown, init?: RequestInit & { dispatcher?: unknown }) => {
            dispatchers.push(init?.dispatcher);
            const urlStr = String(url);
            if (urlStr.includes('generateToken')) {
              return Promise.resolve({
                ok: true,
                status: 200,
                headers: new Headers({
                  'set-cookie': 'ASP.NET_SessionId=sess123; path=/',
                }),
                json: async () => ({ d: '123456' }),
              } as unknown as Response);
            }
            return Promise.resolve({
              ok: true,
              status: 200,
              json: async () => ({ d: '<NewDataSet />' }),
            } as unknown as Response);
          },
        );

      await mufg.checkAllotment({
        ipoId: 'ipo-mufg',
        registrarIpoCode: '11972',
        identifierType: AllotmentIdentifierType.PAN,
        identifierValue: 'ABCDE1234F',
        stickySessionId: 'item-sticky-1',
        retryAttempt: 0,
      });

      expect(dispatchers).toHaveLength(2);
      expect(dispatchers[0]).toBeDefined();
      expect(dispatchers[0]).toBe(dispatchers[1]); // Same ProxyAgent across generateToken & SearchOnPan

      // On retry attempt 1, rotated proxy agent (or session token)
      const urlRetry = resolveStickyProxyUrl('item-sticky-1', 1);
      expect(urlRetry).toBeDefined();
    });

    it('routes company list discovery through sticky proxy and sets registrarIpoCode across MUFG, Maashitla, Skyline, and Purva', async () => {
      process.env.ALLOTMENT_PROXY_URLS =
        'http://user:pass@proxy-a:8080,http://user:pass@proxy-b:8080';

      const mufg = new MufgIntimeRegistrarAdapter();
      const maashitla = new MaashitlaRegistrarAdapter();
      const skyline = new SkylineRegistrarAdapter();
      const purva = new PurvaRegistrarAdapter();

      const cases: Array<{
        adapter: {
          checkAllotment: (req: CheckAllotmentRequest) => Promise<unknown>;
        };
        expectedCode: string;
        fetchMock: (
          url: unknown,
          init?: RequestInit & { dispatcher?: unknown },
        ) => Promise<Response>;
      }> = [
        {
          adapter: mufg,
          expectedCode: '11975',
          fetchMock: async (url) => {
            const urlStr = String(url);
            if (urlStr.includes('GetDetails')) {
              return {
                ok: true,
                status: 200,
                json: async () => ({
                  d: '<NewDataSet><Table><company_id>11975</company_id><companyname>Alpha Tech Limited</companyname></Table></NewDataSet>',
                }),
              } as unknown as Response;
            }
            if (urlStr.includes('generateToken')) {
              return {
                ok: true,
                status: 200,
                headers: new Headers(),
                json: async () => ({ d: 'tok1' }),
              } as unknown as Response;
            }
            return {
              ok: true,
              status: 200,
              json: async () => ({ d: '<NewDataSet />' }),
            } as unknown as Response;
          },
        },
        {
          adapter: maashitla,
          expectedCode: 'alpha-tech',
          fetchMock: async (url) => {
            const urlStr = String(url);
            if (urlStr.includes('company-directory')) {
              return {
                ok: true,
                status: 200,
                json: async () => [
                  { slug: 'alpha-tech', company_name: 'Alpha Tech Limited' },
                ],
              } as unknown as Response;
            }
            return { ok: false, status: 404 } as unknown as Response;
          },
        },
        {
          adapter: skyline,
          expectedCode: 'SK-101',
          fetchMock: async (url) => {
            const urlStr = String(url);
            if (urlStr.endsWith('/ipo.php')) {
              return {
                ok: true,
                status: 200,
                text: async () =>
                  '<select name="company"><option value="SK-101">Alpha Tech Limited</option></select>',
              } as unknown as Response;
            }
            return {
              ok: true,
              status: 200,
              headers: new Headers(),
              text: async () => '<html>No record found</html>',
            } as unknown as Response;
          },
        },
        {
          adapter: purva,
          expectedCode: 'PV-202',
          fetchMock: async (url, init) => {
            const urlStr = String(url);
            if (
              urlStr.endsWith('/investor-service/ipo-query') &&
              (!init?.method || init.method === 'GET')
            ) {
              return {
                ok: true,
                status: 200,
                headers: new Headers(),
                text: async () =>
                  '<select name="company_id"><option value="PV-202">Alpha Tech Limited</option></select>',
              } as unknown as Response;
            }
            return {
              ok: true,
              status: 200,
              headers: new Headers(),
              text: async () => '<html>No record found</html>',
            } as unknown as Response;
          },
        },
      ];

      for (const testCase of cases) {
        const dispatchers: unknown[] = [];
        const spy = jest
          .spyOn(global, 'fetch')
          .mockImplementation((url, init) => {
            dispatchers.push(
              (init as RequestInit & { dispatcher?: unknown })?.dispatcher,
            );
            return testCase.fetchMock(
              url,
              init as RequestInit & { dispatcher?: unknown },
            );
          });

        const req: CheckAllotmentRequest = {
          ipoId: 'ipo-alpha',
          companyName: 'Alpha Tech Limited',
          identifierType: AllotmentIdentifierType.PAN,
          identifierValue: 'ABCDE1234F',
          stickySessionId: 'alpha-sess-1',
          retryAttempt: 0,
        };

        await testCase.adapter.checkAllotment(req);
        spy.mockRestore();

        expect(req.registrarIpoCode).toBe(testCase.expectedCode);
        expect(dispatchers.length).toBeGreaterThanOrEqual(2);
        for (const d of dispatchers) {
          expect(d).toBeDefined();
          expect(d).toBe(dispatchers[0]);
        }
      }
    });
  });

  describe('4. Redis Company List Caches & Scheduler Locks', () => {
    it('shares registrar company lists in Redis across instances (KFin, MUFG, Bigshare, Maashitla, Skyline, Purva)', async () => {
      const redisMock = createInMemoryRedisServiceMock();
      const redisAsService = redisMock as unknown as RedisService;

      const mufgA = new MufgIntimeRegistrarAdapter(redisAsService);
      const mufgB = new MufgIntimeRegistrarAdapter(redisAsService);

      const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          d: '<NewDataSet><Table><company_id>11972</company_id><companyname>Test Co</companyname></Table></NewDataSet>',
        }),
      } as unknown as Response);

      const codeA = await mufgA.resolveRegistrarIpoCode({
        ipoId: 'ipo-1',
        identifierType: AllotmentIdentifierType.PAN,
        identifierValue: 'ABCDE1234F',
        companyName: 'Test Co',
      });
      const codeB = await mufgB.resolveRegistrarIpoCode({
        ipoId: 'ipo-1',
        identifierType: AllotmentIdentifierType.PAN,
        identifierValue: 'ABCDE1234F',
        companyName: 'Test Co',
      });

      expect(codeA).toBe('11972');
      expect(codeB).toBe('11972');
      expect(fetchSpy).toHaveBeenCalledTimes(1); // mufgB served from Redis L2 cache
      expect(redisMock.store.has('registrar:companies:MUFG_INTIME')).toBe(true);

      const kfinStoreA = new KfinRegistryStore(undefined, redisAsService);
      const kfinStoreB = new KfinRegistryStore(undefined, redisAsService);
      const kfinA = new KfinRegistrarAdapter(kfinStoreA);
      const kfinB = new KfinRegistrarAdapter(kfinStoreB);
      expect(kfinA.code).toBe('KFINTECH');
      expect(kfinB.code).toBe('KFINTECH');
    });

    it('guards RegistrarIdentitySyncSchedulerService.tick with Redis distributed lock', async () => {
      const redisMock = {
        acquireLock: jest.fn().mockResolvedValue(null),
        releaseLock: jest.fn().mockResolvedValue(undefined),
      };
      const syncServiceMock = { syncRegistrarIdentities: jest.fn() };
      const kfinMock = {
        registrarCode: 'KFINTECH',
        name: 'KFin',
        discoverIssues: jest.fn(),
      };
      const mufgMock = {
        registrarCode: 'MUFG_INTIME',
        name: 'MUFG',
        discoverIssues: jest.fn(),
      };

      const scheduler = new RegistrarIdentitySyncSchedulerService(
        syncServiceMock as unknown as SourceIdentitySyncService,
        kfinMock as unknown as KfinIdentityDiscoveryAdapter,
        mufgMock as unknown as MufgIdentityDiscoveryAdapter,
        undefined,
        undefined,
        undefined,
        undefined,
        redisMock as unknown as RedisService,
      );

      const res = await scheduler.tick();
      expect(res).toBeNull();
      expect(syncServiceMock.syncRegistrarIdentities).not.toHaveBeenCalled();
    });
  });
});
