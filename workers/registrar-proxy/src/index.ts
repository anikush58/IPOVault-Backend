export interface Env {
  PROXY_SECRET?: string;
}

const ORIGIN_ROUTES: Record<string, string> = {
  '/mufg': 'https://in.mpms.mufg.com',
  '/skyline': 'https://www.skylinerta.com',
  '/maashitla-api': 'https://api.maashitla.com',
  '/maashitla-aws': 'https://pnjbvxj6md.execute-api.ap-south-1.amazonaws.com',
  '/kfintech-api': 'https://0uz601ms56.execute-api.ap-south-1.amazonaws.com',
  '/purva': 'https://www.purvashare.com',
  '/bigshare': 'https://ipo1.bigshareonline.com',
};

const PASS_THROUGH_HEADERS = [
  'accept',
  'accept-language',
  'content-type',
  'cookie',
  'x-requested-with',
  'reqparam',
  'client_id',
  'ngrok-skip-browser-warning',
];

const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

function isAuthorized(request: Request, env: Env): boolean {
  const secret = env.PROXY_SECRET?.trim();
  if (!secret) return true;

  const authHeader = request.headers.get('Authorization') || '';
  const bearerToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const headerToken = request.headers.get('x-proxy-token')?.trim() || '';

  return bearerToken === secret || headerToken === secret;
}

function resolveUpstreamTarget(
  url: URL,
): { prefix: string; upstreamOrigin: string; upstreamPath: string } | null {
  for (const [prefix, upstreamOrigin] of Object.entries(ORIGIN_ROUTES)) {
    if (url.pathname === prefix || url.pathname.startsWith(`${prefix}/`)) {
      const remainder = url.pathname.slice(prefix.length) || '/';
      return {
        prefix,
        upstreamOrigin,
        upstreamPath: `${remainder}${url.search}`,
      };
    }
  }
  return null;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/health') {
      return new Response(
        JSON.stringify({ status: 'ok', service: 'registrar-proxy' }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }

    if (!isAuthorized(request, env)) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const target = resolveUpstreamTarget(url);
    if (!target) {
      return new Response(JSON.stringify({ error: 'Not Found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const upstreamUrl = `${target.upstreamOrigin}${target.upstreamPath}`;
    const headers = new Headers();
    headers.set('User-Agent', request.headers.get('user-agent') || DEFAULT_UA);

    for (const h of PASS_THROUGH_HEADERS) {
      const v = request.headers.get(h);
      if (v) headers.set(h, v);
    }

    if (!headers.has('accept')) {
      headers.set(
        'Accept',
        'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      );
    }

    if (request.headers.get('origin')) {
      headers.set('Origin', target.upstreamOrigin);
    }

    const referer = request.headers.get('referer');
    if (referer) {
      const workerPrefix = `${url.origin}${target.prefix}`;
      headers.set(
        'Referer',
        referer.startsWith(workerPrefix)
          ? `${target.upstreamOrigin}${referer.slice(workerPrefix.length)}`
          : `${target.upstreamOrigin}/`,
      );
    } else {
      headers.set('Referer', `${target.upstreamOrigin}/`);
    }

    const body =
      request.method !== 'GET' && request.method !== 'HEAD'
        ? await request.arrayBuffer()
        : undefined;

    const upstream = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body,
      redirect: 'manual',
    });

    const respHeaders = new Headers();
    const contentType = upstream.headers.get('content-type');
    if (contentType) respHeaders.set('content-type', contentType);

    const location = upstream.headers.get('location');
    if (location) {
      respHeaders.set(
        'location',
        location.startsWith(target.upstreamOrigin)
          ? `${url.origin}${target.prefix}${location.slice(target.upstreamOrigin.length)}`
          : location,
      );
    }

    const hdrsWithCookie = upstream.headers as unknown as {
      getSetCookie?: () => string[];
    };
    const setCookies =
      typeof hdrsWithCookie.getSetCookie === 'function'
        ? hdrsWithCookie.getSetCookie()
        : [];
    if (setCookies.length > 0) {
      for (const c of setCookies) {
        respHeaders.append('set-cookie', c);
      }
    } else {
      const singleCookie = upstream.headers.get('set-cookie');
      if (singleCookie) respHeaders.set('set-cookie', singleCookie);
    }

    const respBody = await upstream.arrayBuffer();
    return new Response(respBody, {
      status: upstream.status,
      headers: respHeaders,
    });
  },
};
