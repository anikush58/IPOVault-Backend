import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { Job, JobsOptions, Queue, Worker } from 'bullmq';
import { AllotmentIdentifierType } from './allotment.types';
import {
  BullRedisConnectionConfig,
  RedisService,
} from '../../redis/redis.service';

export const REGISTRAR_QUEUE_CONFIGS = {
  KFINTECH: {
    queueName: 'allotment-kfintech',
    concurrency: 5,
    limiter: { max: 20, duration: 1000 },
  },
  MUFG_INTIME: {
    queueName: 'allotment-mufg-intime',
    concurrency: 3,
    limiter: { max: 10, duration: 1000 },
  },
  BIGSHARE: {
    queueName: 'allotment-bigshare',
    concurrency: 1,
    limiter: { max: 2, duration: 1000 },
  },
  MAASHITLA: {
    queueName: 'allotment-maashitla',
    concurrency: 3,
    limiter: { max: 10, duration: 1000 },
  },
  SKYLINE: {
    queueName: 'allotment-skyline',
    concurrency: 3,
    limiter: { max: 6, duration: 1000 },
  },
  PURVA: {
    queueName: 'allotment-purva',
    concurrency: 3,
    limiter: { max: 6, duration: 1000 },
  },
} as const;

export type SupportedQueueRegistrarCode = keyof typeof REGISTRAR_QUEUE_CONFIGS;

/**
 * PII-safe BullMQ payload. NEVER contains plaintext PANs.
 * Either references a UserSavedPan by (userId, identifierHash) or carries an AES-256-GCM ciphertext.
 */
export interface AllotmentQueueItemPayload {
  jobId: string;
  itemId: string;
  userId: string;
  ipoId: string;
  registrarCode: string;
  identifierType: AllotmentIdentifierType;
  identifierHash: string;
  encryptedIdentifier?: string;
  forceRefresh?: boolean;
}

export interface AllotmentEnqueueOptions {
  priority?: number;
  delayMs?: number;
  attempts?: number;
}

export type AllotmentItemProcessorFn = (
  payload: AllotmentQueueItemPayload,
  context: { attempt: number; maxAttempts: number },
) => Promise<void>;

export class RegistrarRateLimitRetryError extends Error {
  constructor(message = 'Registrar rate limit exceeded; retry scheduled') {
    super(message);
    this.name = 'RegistrarRateLimitRetryError';
  }
}

@Injectable()
export class AllotmentQueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AllotmentQueueService.name);
  private readonly queues = new Map<SupportedQueueRegistrarCode, Queue>();
  private readonly workers = new Map<SupportedQueueRegistrarCode, Worker>();
  private itemProcessor: AllotmentItemProcessorFn | null = null;
  private initialized = false;

  constructor(@Optional() private readonly redisService?: RedisService) {}

  public registerItemProcessor(processor: AllotmentItemProcessorFn): void {
    this.itemProcessor = processor;
  }

  public isQueueEnabled(): boolean {
    if (process.env.ALLOTMENT_QUEUE_ENABLED === 'false') {
      return false;
    }
    return Boolean(this.redisService?.getBullConnectionOptions());
  }

  public isQueueActive(): boolean {
    return this.initialized && this.queues.size > 0;
  }

  public getQueueNameForRegistrar(registrarCode: string): string {
    const key = this.resolveRegistrarKey(registrarCode);
    return REGISTRAR_QUEUE_CONFIGS[key].queueName;
  }

  public resolveRegistrarKey(
    registrarCode: string,
  ): SupportedQueueRegistrarCode {
    const upper = (registrarCode || '').trim().toUpperCase();
    if (upper in REGISTRAR_QUEUE_CONFIGS) {
      return upper as SupportedQueueRegistrarCode;
    }
    return 'KFINTECH';
  }

  public getRateLimitMaxRetries(): number {
    const raw = Number(process.env.ALLOTMENT_RATE_LIMIT_MAX_RETRIES ?? 4);
    if (Number.isFinite(raw) && raw >= 0 && raw <= 10) {
      return Math.floor(raw);
    }
    return 4;
  }

  public getRateLimitBackoffBaseMs(): number {
    const raw = Number(
      process.env.ALLOTMENT_RATE_LIMIT_BACKOFF_BASE_MS ?? 3000,
    );
    if (Number.isFinite(raw) && raw >= 100) {
      return Math.floor(raw);
    }
    return 3000;
  }

  async onModuleInit(): Promise<void> {
    const conn = this.redisService?.getBullConnectionOptions();
    if (!conn || process.env.ALLOTMENT_QUEUE_ENABLED === 'false') {
      return;
    }

    await this.initializeQueuesAndWorkers(conn);
  }

  public async initializeQueuesAndWorkers(
    connection: BullRedisConnectionConfig,
    factories?: {
      createQueue?: (
        name: string,
        opts: { connection: BullRedisConnectionConfig; prefix: string },
      ) => Queue;
      createWorker?: (
        name: string,
        processor: (job: Job<AllotmentQueueItemPayload>) => Promise<void>,
        opts: Record<string, unknown>,
      ) => Worker;
    },
  ): Promise<void> {
    if (this.initialized) return;

    const prefix = this.redisService?.getBullPrefix() || 'ipovault:bull';
    const baseBackoffMs = this.getRateLimitBackoffBaseMs();

    for (const [code, cfg] of Object.entries(REGISTRAR_QUEUE_CONFIGS) as Array<
      [
        SupportedQueueRegistrarCode,
        (typeof REGISTRAR_QUEUE_CONFIGS)[SupportedQueueRegistrarCode],
      ]
    >) {
      const queue = factories?.createQueue
        ? factories.createQueue(cfg.queueName, { connection, prefix })
        : new Queue(cfg.queueName, {
            connection,
            prefix,
          });

      const workerOpts = {
        connection,
        prefix,
        concurrency: cfg.concurrency,
        limiter: cfg.limiter,
        settings: {
          backoffStrategy: (attemptsMade: number) => {
            const exp = Math.pow(2, Math.max(0, attemptsMade - 1));
            const jitter = Math.floor(Math.random() * 1000);
            return baseBackoffMs * exp + jitter;
          },
        },
      };

      const processorFn = async (job: Job<AllotmentQueueItemPayload>) => {
        if (!this.itemProcessor) {
          throw new Error(
            'AllotmentQueueService itemProcessor is not registered yet',
          );
        }
        const maxAttempts = job.opts.attempts ?? 1;
        await this.itemProcessor(job.data, {
          attempt: job.attemptsMade,
          maxAttempts,
        });
      };

      const worker = factories?.createWorker
        ? factories.createWorker(cfg.queueName, processorFn, workerOpts)
        : new Worker<AllotmentQueueItemPayload>(
            cfg.queueName,
            processorFn,
            workerOpts as never,
          );

      worker.on?.('failed', (job, err) => {
        if (err instanceof RegistrarRateLimitRetryError) {
          this.logger.warn(
            `Rate-limited item ${job?.data?.itemId || 'unknown'} on ${cfg.queueName} (attempt ${job?.attemptsMade ?? 0}/${job?.opts?.attempts ?? 1}); scheduled backoff retry`,
          );
        } else {
          this.logger.error(
            `BullMQ worker error on ${cfg.queueName} for item ${job?.data?.itemId || 'unknown'}: ${err?.message || err}`,
          );
        }
      });

      this.queues.set(code, queue);
      this.workers.set(code, worker);
    }

    this.initialized = true;
    this.logger.log(
      `Initialized BullMQ per-registrar queues & workers (${this.queues.size} registrars)`,
    );
  }

  async onModuleDestroy(): Promise<void> {
    const closeWorkers = Array.from(this.workers.values()).map((w) =>
      w.close?.().catch(() => undefined),
    );
    const closeQueues = Array.from(this.queues.values()).map((q) =>
      q.close?.().catch(() => undefined),
    );
    await Promise.all([...closeWorkers, ...closeQueues]);
    this.workers.clear();
    this.queues.clear();
    this.initialized = false;
  }

  public async enqueueItem(
    registrarCode: string,
    payload: AllotmentQueueItemPayload,
    options: AllotmentEnqueueOptions = {},
  ): Promise<boolean> {
    const key = this.resolveRegistrarKey(registrarCode);
    const queue = this.queues.get(key);
    if (!queue) {
      return false;
    }

    // Strict PII invariant: reject any accidental plaintext identifier field
    const unsafeRecord = payload as unknown as Record<string, unknown>;
    if ('pan' in unsafeRecord || 'identifierValue' in unsafeRecord) {
      throw new Error(
        'PII Security Violation: plaintext identifier must never be enqueued in Redis',
      );
    }

    const attempts = options.attempts ?? this.getRateLimitMaxRetries() + 1;
    const jobOptions: JobsOptions = {
      jobId: `${payload.jobId}__${payload.itemId}__${Date.now()}`,
      priority: options.priority ?? 1,
      ...(options.delayMs && options.delayMs > 0
        ? { delay: Math.round(options.delayMs) }
        : {}),
      attempts,
      backoff: { type: 'registrar-jitter' },
      removeOnComplete: { age: 3600, count: 1000 },
      removeOnFail: { age: 86400, count: 2000 },
    };

    await queue.add('check-allotment-item', payload, jobOptions);
    return true;
  }
}
