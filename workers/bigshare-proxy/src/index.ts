export interface Env {
  PROXY_SECRET?: string;
}

const BIGSHARE_SERVERS = [
  'https://ipo1.bigshareonline.com',
  'https://ipo.bigshareonline.com',
  'https://ipo2.bigshareonline.com',
];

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
        JSON.stringify({ status: 'ok', service: 'bigshare-proxy' }),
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

    if (request.method === 'GET' && url.pathname === '/ipo_status.html') {
      let lastStatus = 502;
      let lastBody = 'Upstream Bigshare servers unavailable';
      let lastCaptchaBody: string | null = null;
      let lastCaptchaServer: string | null = null;

      for (const server of BIGSHARE_SERVERS) {
        try {
          const upstream = await fetch(`${server}/ipo_status.html`, {
            method: 'GET',
            headers: {
              'User-Agent': USER_AGENT,
              Accept:
                'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
              'Accept-Language': 'en-US,en;q=0.9',
              Referer: `${server}/`,
            },
          });

          lastStatus = upstream.status;
          const body = await upstream.text();
          lastBody = body;

          if (upstream.ok) {
            const hasCaptcha =
              /CAPTCHA_DETECTED|txtCaptcha|<img[^>]*captcha/i.test(body);
            if (!hasCaptcha) {
              return new Response(body, {
                status: 200,
                headers: {
                  'Content-Type': 'text/html; charset=utf-8',
                  'X-Bigshare-Server': server,
                },
              });
            }
            if (!lastCaptchaBody) {
              lastCaptchaBody = body;
              lastCaptchaServer = server;
            }
          }
        } catch (err) {
          lastBody = err instanceof Error ? err.message : String(err);
        }
      }

      if (lastCaptchaBody && lastCaptchaServer) {
        return new Response(lastCaptchaBody, {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'X-Bigshare-Server': lastCaptchaServer,
            'X-Bigshare-Captcha': '1',
          },
        });
      }

      return new Response(lastBody, {
        status: lastStatus,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }

    if (
      request.method === 'POST' &&
      url.pathname === '/Data.aspx/FetchIpodetails'
    ) {
      const payload = await request.text();
      let lastStatus = 502;
      let lastBody = 'Upstream Bigshare lookup failed';

      for (const server of BIGSHARE_SERVERS) {
        try {
          const upstream = await fetch(`${server}/Data.aspx/FetchIpodetails`, {
            method: 'POST',
            headers: {
              'User-Agent': USER_AGENT,
              Accept: 'application/json, text/javascript, */*; q=0.01',
              'Accept-Language': 'en-US,en;q=0.9',
              'Content-Type': 'application/json; charset=UTF-8',
              'X-Requested-With': 'XMLHttpRequest',
              Origin: server,
              Referer: `${server}/ipo_status.html`,
            },
            body: payload,
          });

          lastStatus = upstream.status;
          const body = await upstream.text();
          lastBody = body;

          if (upstream.ok) {
            return new Response(body, {
              status: 200,
              headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'X-Bigshare-Server': server,
              },
            });
          }
        } catch (err) {
          lastBody = err instanceof Error ? err.message : String(err);
        }
      }

      return new Response(lastBody, {
        status: lastStatus,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }

    return new Response(JSON.stringify({ error: 'Not Found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  },
};
