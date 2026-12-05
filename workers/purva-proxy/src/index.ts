export interface Env {
  PROXY_SECRET?: string;
}

const PURVA_ORIGIN = 'https://www.purvashare.com';
const USER_AGENT =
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/health') {
      return new Response(
        JSON.stringify({ status: 'ok', service: 'purva-proxy' }),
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

    if (
      (request.method === 'GET' || request.method === 'POST') &&
      url.pathname.startsWith('/investor-service/ipo-query')
    ) {
      const upstreamUrl = `${PURVA_ORIGIN}${url.pathname}${url.search}`;
      const headers: Record<string, string> = {
        'User-Agent': USER_AGENT,
        Accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        Referer: `${PURVA_ORIGIN}/investor-service/ipo-query`,
      };

      const cookie = request.headers.get('Cookie');
      if (cookie) headers['Cookie'] = cookie;

      if (request.method === 'POST') {
        headers['Origin'] = PURVA_ORIGIN;
        headers['Content-Type'] =
          request.headers.get('Content-Type') ||
          'application/x-www-form-urlencoded';
      }

      const body =
        request.method === 'POST' ? await request.text() : undefined;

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
          location.startsWith(PURVA_ORIGIN)
            ? `${url.origin}${location.slice(PURVA_ORIGIN.length)}`
            : location,
        );
      }

      const setCookies =
        typeof (upstream.headers as unknown as { getSetCookie?: () => string[] })
          .getSetCookie === 'function'
          ? (
              upstream.headers as unknown as { getSetCookie: () => string[] }
            ).getSetCookie()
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
    }

    return new Response(JSON.stringify({ error: 'Not Found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  },
};
