import {
  Injectable,
  Logger,
  OnModuleDestroy,
  Optional,
} from '@nestjs/common';
import { Subject } from 'rxjs';
import { RedisService } from '../../redis/redis.service';

export interface IpoCatalogSyncState {
  version: number;
  updatedAt: string;
  reason?: string;
  ipoId?: string;
  status?: string;
}

const REDIS_SYNC_VERSION_KEY = 'ipo:catalog:sync_version';
const REDIS_SYNC_TTL_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class IpoSyncVersionService implements OnModuleDestroy {
  private readonly logger = new Logger(IpoSyncVersionService.name);
  private readonly events$ = new Subject<IpoCatalogSyncState>();
  private state: IpoCatalogSyncState = {
    version: Date.now(),
    updatedAt: new Date().toISOString(),
    reason: 'boot',
  };

  constructor(@Optional() private readonly redisService?: RedisService) {}

  onModuleDestroy(): void {
    this.events$.complete();
  }

  public async getVersionState(): Promise<IpoCatalogSyncState> {
    if (this.redisService?.isAvailable()) {
      try {
        const stored =
          await this.redisService.getJson<IpoCatalogSyncState>(
            REDIS_SYNC_VERSION_KEY,
          );
        if (stored && typeof stored.version === 'number' && stored.version > this.state.version) {
          this.state = stored;
        }
      } catch (err) {
        this.logger.debug(
          `Redis sync version read fallback: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
    return { ...this.state };
  }

  public bumpVersion(meta?: {
    ipoId?: string;
    status?: string;
    reason?: string;
  }): IpoCatalogSyncState {
    const now = Date.now();
    const nextVersion = Math.max(now, this.state.version + 1);
    this.state = {
      version: nextVersion,
      updatedAt: new Date(now).toISOString(),
      ...(meta?.reason ? { reason: meta.reason } : {}),
      ...(meta?.ipoId ? { ipoId: meta.ipoId } : {}),
      ...(meta?.status ? { status: meta.status } : {}),
    };

    if (this.redisService?.isAvailable()) {
      void this.redisService
        .setJson(REDIS_SYNC_VERSION_KEY, this.state, REDIS_SYNC_TTL_MS)
        .catch(() => {});
    }

    if (!this.events$.closed) {
      this.events$.next({ ...this.state });
    }

    return { ...this.state };
  }

  public subscribe(listener: (event: IpoCatalogSyncState) => void): () => void {
    const sub = this.events$.subscribe(listener);
    return () => sub.unsubscribe();
  }
}
