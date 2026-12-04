import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import Redis, { RedisOptions } from 'ioredis';
import { Env } from '../config/env';

export interface BullRedisConnectionConfig {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db?: number;
  tls?: Record<string, unknown>;
  maxRetriesPerRequest: null;
  enableReadyCheck: false;
}

const RELEASE_LOCK_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

const EXTEND_LOCK_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("pexpire", KEYS[1], ARGV[2])
else
  return 0
end
`;

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private readonly keyPrefix: string;
  private readonly redisUrl: string | undefined;

  // Process-local fallback lock store when Redis is not configured
  private readonly localLocks = new Map<
    string,
    { token: string; expiresAt: number }
  >();

  constructor(@Optional() config?: ConfigService<Env, true>) {
    this.redisUrl =
      (
        config?.get('REDIS_URL', { infer: true }) ?? process.env.REDIS_URL
      )?.trim() || undefined;
    this.keyPrefix =
      (
        config?.get('REDIS_KEY_PREFIX', { infer: true }) ??
        process.env.REDIS_KEY_PREFIX
      )?.trim() || 'ipovault:';
  }

  async onModuleInit(): Promise<void> {
    if (!this.redisUrl) {
      this.logger.log(
        'REDIS_URL not configured; Redis caches, distributed locks, and BullMQ queues running in single-instance fallback mode.',
      );
      return;
    }

    try {
      const options = this.buildRedisOptions(this.redisUrl);
      this.client = new Redis({
        ...options,
        maxRetriesPerRequest: 2,
        lazyConnect: true,
      });

      this.client.on('error', (err: Error) => {
        this.logger.warn(`Redis client error: ${err.message}`);
      });

      await this.client.connect();
      this.logger.log('Connected to Redis successfully.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `Failed to connect to Redis (${msg}); falling back gracefully.`,
      );
      if (this.client) {
        this.client.disconnect();
        this.client = null;
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      const client = this.client;
      this.client = null;
      try {
        await client.quit();
      } catch {
        client.disconnect();
      }
    }
    this.localLocks.clear();
  }

  public isAvailable(): boolean {
    if (!this.client) return false;
    return (
      this.client.status === 'ready' ||
      this.client.status === 'connect' ||
      this.client.status === 'connecting'
    );
  }

  public getKeyPrefix(): string {
    return this.keyPrefix;
  }

  public getBullPrefix(): string {
    const clean = this.keyPrefix.replace(/:+$/, '');
    return clean ? `${clean}:bull` : 'bull';
  }

  public getBullConnectionOptions(): BullRedisConnectionConfig | null {
    if (!this.redisUrl) return null;
    return this.buildBullConnectionOptions(this.redisUrl);
  }

  private buildRedisOptions(urlStr: string): RedisOptions {
    const parsed = new URL(urlStr);
    const dbSegment = parsed.pathname?.replace(/^\//, '');
    const db = dbSegment ? parseInt(dbSegment, 10) : 0;

    return {
      host: parsed.hostname || '127.0.0.1',
      port: parsed.port ? parseInt(parsed.port, 10) : 6379,
      ...(parsed.username
        ? { username: decodeURIComponent(parsed.username) }
        : {}),
      ...(parsed.password
        ? { password: decodeURIComponent(parsed.password) }
        : {}),
      ...(Number.isFinite(db) && db > 0 ? { db } : {}),
      ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}),
    };
  }

  private buildBullConnectionOptions(
    urlStr: string,
  ): BullRedisConnectionConfig {
    const base = this.buildRedisOptions(urlStr);
    return {
      host: base.host || '127.0.0.1',
      port: base.port || 6379,
      ...(base.username ? { username: base.username } : {}),
      ...(base.password ? { password: base.password } : {}),
      ...(base.db !== undefined ? { db: base.db } : {}),
      ...(base.tls ? { tls: base.tls as Record<string, unknown> } : {}),
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    };
  }

  private prefixKey(key: string): string {
    return key.startsWith(this.keyPrefix) ? key : `${this.keyPrefix}${key}`;
  }

  public async getJson<T>(key: string): Promise<T | null> {
    if (!this.isAvailable() || !this.client) return null;
    try {
      const raw = await this.client.get(this.prefixKey(key));
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch (err: unknown) {
      this.logger.debug(
        `Redis getJson failed for '${key}': ${(err as Error)?.message || err}`,
      );
      return null;
    }
  }

  public async setJson(
    key: string,
    value: unknown,
    ttlMs?: number,
  ): Promise<boolean> {
    if (!this.isAvailable() || !this.client) return false;
    try {
      const serialized = JSON.stringify(value);
      const fullKey = this.prefixKey(key);
      if (ttlMs && ttlMs > 0) {
        await this.client.set(fullKey, serialized, 'PX', Math.round(ttlMs));
      } else {
        await this.client.set(fullKey, serialized);
      }
      return true;
    } catch (err: unknown) {
      this.logger.debug(
        `Redis setJson failed for '${key}': ${(err as Error)?.message || err}`,
      );
      return false;
    }
  }

  public async del(key: string): Promise<void> {
    if (!this.isAvailable() || !this.client) return;
    try {
      await this.client.del(this.prefixKey(key));
    } catch (err: unknown) {
      this.logger.debug(
        `Redis del failed for '${key}': ${(err as Error)?.message || err}`,
      );
    }
  }

  /**
   * Acquires a distributed lock via Redis `SET key token PX ttlMs NX`.
   * Falls back to a process-local lock map when Redis is not configured.
   * Returns an opaque lock token if acquired, or `null` if another holder owns it.
   */
  public async acquireLock(key: string, ttlMs: number): Promise<string | null> {
    const token = randomUUID();
    const fullKey = this.prefixKey(key);

    if (this.isAvailable() && this.client) {
      try {
        const res = await this.client.set(
          fullKey,
          token,
          'PX',
          Math.max(1000, Math.round(ttlMs)),
          'NX',
        );
        return res === 'OK' ? token : null;
      } catch (err: unknown) {
        this.logger.warn(
          `Redis acquireLock failed for '${key}': ${(err as Error)?.message || err}`,
        );
        // Fail open to local lock on transient Redis disconnect so single instance still runs
      }
    }

    const now = Date.now();
    const existing = this.localLocks.get(fullKey);
    if (existing && existing.expiresAt > now) {
      return null;
    }
    this.localLocks.set(fullKey, {
      token,
      expiresAt: now + Math.max(1000, Math.round(ttlMs)),
    });
    return token;
  }

  /**
   * Extends a held distributed lock only if the caller still owns the token.
   */
  public async extendLock(
    key: string,
    token: string,
    ttlMs: number,
  ): Promise<boolean> {
    const fullKey = this.prefixKey(key);
    const boundedTtl = Math.max(1000, Math.round(ttlMs));

    if (this.isAvailable() && this.client) {
      try {
        const res = await this.client.eval(
          EXTEND_LOCK_LUA,
          1,
          fullKey,
          token,
          String(boundedTtl),
        );
        return Number(res) === 1;
      } catch (err: unknown) {
        this.logger.debug(
          `Redis extendLock failed for '${key}': ${(err as Error)?.message || err}`,
        );
      }
    }

    const local = this.localLocks.get(fullKey);
    if (local && local.token === token) {
      local.expiresAt = Date.now() + boundedTtl;
      return true;
    }

    return false;
  }

  /**
   * Releases a distributed lock only if the caller still owns the token.
   */
  public async releaseLock(key: string, token: string): Promise<void> {
    const fullKey = this.prefixKey(key);

    const local = this.localLocks.get(fullKey);
    if (local && local.token === token) {
      this.localLocks.delete(fullKey);
    }

    if (this.isAvailable() && this.client) {
      try {
        await this.client.eval(RELEASE_LOCK_LUA, 1, fullKey, token);
      } catch (err: unknown) {
        this.logger.debug(
          `Redis releaseLock failed for '${key}': ${(err as Error)?.message || err}`,
        );
      }
    }
  }
}
