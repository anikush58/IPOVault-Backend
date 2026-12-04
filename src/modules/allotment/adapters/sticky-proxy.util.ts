import { createHash, randomUUID } from 'crypto';
import { ProxyAgent } from 'undici';

const proxyAgentCache = new Map<string, ProxyAgent>();
const MAX_CACHED_PROXY_AGENTS = 100;

/**
 * Parses configured egress proxy URLs from ALLOTMENT_PROXY_URLS or ALLOTMENT_PROXY_URL.
 */
export function getConfiguredProxyUrls(): string[] {
  const multi = process.env.ALLOTMENT_PROXY_URLS?.trim();
  if (multi) {
    return multi
      .split(',')
      .map((u) => u.trim())
      .filter((u) => u.length > 0 && /^https?:\/\//i.test(u));
  }

  const single = process.env.ALLOTMENT_PROXY_URL?.trim();
  if (single && /^https?:\/\//i.test(single)) {
    return [single];
  }

  return [];
}

/**
 * Resolves a single sticky egress proxy URL for a multi-step lookup.
 * Pins the same proxy IP/session across all HTTP steps sharing `sessionId` and `retryAttempt`,
 * while rotating across different lookups or BullMQ retry attempts.
 */
export function resolveStickyProxyUrl(
  sessionId?: string,
  retryAttempt = 0,
): string | undefined {
  const proxies = getConfiguredProxyUrls();
  if (proxies.length === 0) {
    return undefined;
  }

  const cleanSession =
    (sessionId || randomUUID()).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) ||
    'sess';
  const attempt = Math.max(0, Math.floor(retryAttempt));

  const digest = createHash('sha256')
    .update(`${cleanSession}:${attempt}`)
    .digest();
  const index = digest.readUInt32BE(0) % proxies.length;
  const selected = proxies[index];

  const stickyToken = `${cleanSession}_r${attempt}`;
  if (selected.includes('{sessionId}') || selected.includes('{session}')) {
    return selected
      .replace(/\{sessionId\}/g, stickyToken)
      .replace(/\{session\}/g, stickyToken);
  }

  return selected;
}

/**
 * Returns a cached undici ProxyAgent pinned to the sticky proxy URL for this lookup.
 * Returns undefined when no proxy is configured.
 */
export function getStickyProxyDispatcher(
  sessionId?: string,
  retryAttempt = 0,
): ProxyAgent | undefined {
  const proxyUrl = resolveStickyProxyUrl(sessionId, retryAttempt);
  if (!proxyUrl) {
    return undefined;
  }

  const existing = proxyAgentCache.get(proxyUrl);
  if (existing) {
    return existing;
  }

  if (proxyAgentCache.size >= MAX_CACHED_PROXY_AGENTS) {
    const oldestKey = proxyAgentCache.keys().next().value;
    if (oldestKey) {
      const oldest = proxyAgentCache.get(oldestKey);
      proxyAgentCache.delete(oldestKey);
      void oldest?.close().catch(() => undefined);
    }
  }

  const agent = new ProxyAgent(proxyUrl);
  proxyAgentCache.set(proxyUrl, agent);
  return agent;
}

export async function clearStickyProxyCache(): Promise<void> {
  const agents = Array.from(proxyAgentCache.values());
  proxyAgentCache.clear();
  await Promise.all(agents.map((a) => a.close().catch(() => undefined)));
}
