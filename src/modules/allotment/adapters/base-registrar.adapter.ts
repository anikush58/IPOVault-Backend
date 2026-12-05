import { randomUUID } from 'crypto';
import type { ProxyAgent } from 'undici';
import {
  AllotmentIdentifierType,
  AllotmentStatus,
  CheckAllotmentRequest,
  IRegistrarAdapter,
  NormalizedAllotmentResult,
} from '../allotment.types';
import { maskIdentifier } from '../allotment.utils';
import { getStickyProxyDispatcher } from './sticky-proxy.util';

export interface BaseFetchOptions extends RequestInit {
  timeoutMs?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  dispatcher?: ProxyAgent;
}

export abstract class BaseRegistrarAdapter implements IRegistrarAdapter {
  abstract readonly code: string;
  abstract readonly name: string;
  abstract readonly supportedIdentifiers: Set<AllotmentIdentifierType>;
  readonly defaultConcurrency: number = 3;

  supportsIdentifier(type: AllotmentIdentifierType): boolean {
    return this.supportedIdentifiers.has(type);
  }

  abstract checkAllotment(
    request: CheckAllotmentRequest,
  ): Promise<NormalizedAllotmentResult>;

  abstract resolveRegistrarIpoCode(
    request: CheckAllotmentRequest,
  ): Promise<string | NormalizedAllotmentResult>;

  /**
   * Creates a single sticky proxy dispatcher pinned to one lookup session
   * so multi-step cookie/CSRF flows (MUFG, Skyline, Purva) keep the same egress IP.
   */
  protected createStickyDispatcher(
    request?: Pick<CheckAllotmentRequest, 'stickySessionId' | 'retryAttempt'>,
  ): ProxyAgent | undefined {
    const sessionId = request?.stickySessionId || randomUUID();
    return getStickyProxyDispatcher(sessionId, request?.retryAttempt ?? 0);
  }

  /**
   * Safe fetch utility with configurable request timeout, standard application User-Agent header,
   * optional sticky proxy dispatcher, bounded retries, and exponential backoff for transient network issues.
   */
  protected async fetchWithRetry(
    url: string,
    options: BaseFetchOptions = {},
  ): Promise<Response> {
    const {
      timeoutMs = 8000,
      maxRetries = 2,
      retryDelayMs = 500,
      headers: userHeaders,
      dispatcher,
      ...restOptions
    } = options;

    const headers: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      Accept: 'application/json, text/plain, */*',
      'Accept-Language': 'en-US,en;q=0.9',
      ...(userHeaders as Record<string, string>),
    };

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const fetchInit: RequestInit & { dispatcher?: ProxyAgent } = {
          ...restOptions,
          headers,
          signal: controller.signal,
          ...(dispatcher ? { dispatcher } : {}),
        };

        const response = await fetch(url, fetchInit);

        clearTimeout(timeoutId);

        if (
          response.ok ||
          (restOptions.redirect === 'manual' &&
            response.status >= 300 &&
            response.status < 400) ||
          response.status === 404 ||
          response.status === 429 ||
          response.status === 403
        ) {
          return response;
        }

        throw new Error(
          `HTTP Error ${response.status}: ${response.statusText}`,
        );
      } catch (err: unknown) {
        clearTimeout(timeoutId);
        lastError = err instanceof Error ? err : new Error(String(err));

        if (attempt < maxRetries) {
          const delay = retryDelayMs * Math.pow(2, attempt);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    throw (
      lastError ||
      new Error(
        `Failed to fetch from ${this.name} after ${maxRetries + 1} attempts`,
      )
    );
  }

  /**
   * Returns `x-proxy-token` header only when targeting the configured proxy base URL,
   * preventing secret leakage to upstream registrar servers.
   */
  protected buildProxyHeaders(
    serverUrl: string,
    configuredBase?: string,
    proxyToken?: string,
  ): Record<string, string> {
    const cleanBase = configuredBase?.trim().replace(/\/+$/, '');
    const cleanToken = (
      proxyToken ?? process.env.REGISTRAR_PROXY_TOKEN
    )?.trim();
    if (!cleanBase || !cleanToken) {
      return {};
    }
    const cleanServer = serverUrl.trim().replace(/\/+$/, '');
    if (cleanServer !== cleanBase && !cleanServer.startsWith(`${cleanBase}/`)) {
      return {};
    }
    return { 'x-proxy-token': cleanToken };
  }

  protected isFailoverResult(result: NormalizedAllotmentResult): boolean {
    return (
      result.status === AllotmentStatus.SOURCE_UNAVAILABLE ||
      result.status === AllotmentStatus.RATE_LIMITED
    );
  }

  /**
   * Executes a single- or multi-step registrar lookup against candidate base URLs in order,
   * failing over to the next candidate on network errors, rate limits, or upstream unavailability.
   */
  protected async executeWithBaseFallback<T>(
    rawCandidates: Array<string | undefined | null>,
    runner: (baseUrl: string) => Promise<T>,
    shouldFallback: (result: T) => boolean,
    onFallback?: (failedBase: string, nextBase: string, reason: string) => void,
  ): Promise<T> {
    const candidates = Array.from(
      new Set(
        rawCandidates
          .map((c) => c?.trim().replace(/\/+$/, ''))
          .filter((c): c is string => Boolean(c)),
      ),
    );

    if (candidates.length === 0) {
      throw new Error(`No candidate base URLs configured for ${this.name}`);
    }

    let lastResult: T | undefined;
    let lastError: unknown;

    for (let i = 0; i < candidates.length; i++) {
      const baseUrl = candidates[i];
      const hasNext = i + 1 < candidates.length;
      try {
        const result = await runner(baseUrl);
        if (!hasNext || !shouldFallback(result)) {
          return result;
        }
        lastResult = result;
        const statusHint =
          result && typeof result === 'object' && 'status' in result
            ? String((result as { status: unknown }).status)
            : 'retryable result';
        onFallback?.(baseUrl, candidates[i + 1], statusHint);
      } catch (err: unknown) {
        lastError = err;
        if (!hasNext) {
          throw err;
        }
        const msg = err instanceof Error ? err.message : String(err);
        onFallback?.(baseUrl, candidates[i + 1], msg);
      }
    }

    if (lastResult !== undefined) {
      return lastResult;
    }
    throw lastError;
  }

  /**
   * Parses an upstream share count safely into a finite non-negative integer,
   * preventing NaN or Infinity from leaking into normalized results or Prisma.
   */
  protected parseShareCount(value: unknown, fallback = 0): number {
    if (typeof value === 'number') {
      return Number.isFinite(value) && value >= 0
        ? Math.trunc(value)
        : fallback;
    }
    if (typeof value === 'string') {
      const cleaned = value.replace(/,/g, '').trim();
      if (!cleaned) return fallback;
      const parsed = Number(cleaned);
      return Number.isFinite(parsed) && parsed >= 0
        ? Math.trunc(parsed)
        : fallback;
    }
    return fallback;
  }

  private lastLiveCompanyListFetchedAt = 0;

  protected static readonly DEFAULT_LIVE_REFRESH_COOLDOWN_MS = 60_000;

  /**
   * Returns true only when a forced live company-list refresh was requested AND
   * either we have no cached list yet or the per-adapter cooldown has elapsed.
   */
  protected getEffectiveForceRefresh(
    requestedForceRefresh?: boolean,
    hasCachedData = false,
    bypassCooldown = false,
    cooldownMs: number = BaseRegistrarAdapter.DEFAULT_LIVE_REFRESH_COOLDOWN_MS,
  ): boolean {
    if (!requestedForceRefresh) {
      return false;
    }
    if (bypassCooldown || !hasCachedData || this.lastLiveCompanyListFetchedAt <= 0) {
      return true;
    }
    const elapsed = Date.now() - this.lastLiveCompanyListFetchedAt;
    return elapsed < 0 || elapsed >= cooldownMs;
  }

  /**
   * Records that this adapter just completed a live company-list fetch so
   * consecutive per-IPO probes within the same tick reuse the fresh list.
   */
  protected markLiveCompanyListFetched(): void {
    this.lastLiveCompanyListFetchedAt = Date.now();
  }

  /**
   * Classifies pre-declaration, captcha, and transient portal messages before
   * adapters fall back to APPLICATION_NOT_FOUND during canary probes.
   */
  protected classifyAllotmentTextStatus(
    rawText?: string | null,
  ): AllotmentStatus | null {
    if (!rawText) {
      return null;
    }
    const normalized = rawText
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!normalized) {
      return null;
    }

    if (
      /\bnot\s+(?:yet\s+)?(?:declared|finali[sz]ed|published|uploaded|released|announced)\b/i.test(
        normalized,
      ) ||
      /\b(?:allotment|result|results|basis\s+of\s+allotment|status)\s+(?:is\s+|are\s+)?not\s+(?:yet\s+)?available\b/i.test(
        normalized,
      ) ||
      /\b(?:not\s+yet\s+available|yet\s+to\s+be\s+(?:declared|finali[sz]ed|published|uploaded|released|announced)|(?:allotment|basis\s+of\s+allotment)\s+(?:is\s+)?(?:under|in)\s+process|(?:allotment|result|results)\s+(?:is\s+|are\s+)?awaited|allotment\s+not\s+live|coming\s+soon)\b/i.test(
        normalized,
      )
    ) {
      return AllotmentStatus.NOT_YET_AVAILABLE;
    }

    if (
      /\b(?:captcha_detected|invalid\s+captcha|captcha\s+(?:failed|incorrect|mismatch)|enter\s+(?:the\s+)?captcha)\b/i.test(
        normalized,
      )
    ) {
      return AllotmentStatus.CAPTCHA_REQUIRED;
    }

    if (
      /\b(?:invalid\s+csrf|csrf\s+(?:token\s+)?(?:mismatch|failed|invalid|expired|verification)|session\s+(?:expired|timed?\s*out)|security\s+token\s+(?:invalid|expired|mismatch)|too\s+many\s+requests|rate\s+limit|service\s+temporarily\s+unavailable|temporarily\s+unavailable|server\s+busy|gateway\s+timeout|bad\s+gateway|internal\s+server\s+error|try\s+again\s+later|access\s+denied|cloudflare)\b/i.test(
        normalized,
      )
    ) {
      return AllotmentStatus.TEMPORARY_ERROR;
    }

    return null;
  }

  /**
   * Helper to format a safe fallback result when an adapter encounters external failures.
   */
  protected createErrorResult(
    request: CheckAllotmentRequest,
    status: AllotmentStatus,
    errorMessage: string,
  ): NormalizedAllotmentResult {
    return {
      status,
      sourceCode: this.code,
      checkedAt: new Date(),
      errorMessage: `[${this.code}] ${errorMessage} (ID: ${maskIdentifier(request.identifierValue, request.identifierType)})`,
    };
  }
}
