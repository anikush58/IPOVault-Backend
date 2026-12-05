import { AllotmentIdentifierType, AllotmentStatus } from '../allotment.types';
import { SkylineRegistrarAdapter } from './skyline-registrar.adapter';

describe('SkylineRegistrarAdapter Production Contract Tests', () => {
  let adapter: SkylineRegistrarAdapter;

  const mockRequest = {
    ipoId: '11111111-1111-1111-1111-111111111111',
    registrarIpoCode: '3418',
    identifierType: AllotmentIdentifierType.PAN,
    identifierValue: 'ABCDE1234F',
    companyName: 'ACETECH E-COMMERCE LIMITED',
  };

  const sampleHtmlTableAllotted = `
    <html>
      <body>
        <div class="resultsec">
          <table class="table table-bordered">
            <thead>
              <tr>
                <th>Investor Name</th>
                <th>Application No</th>
                <th>DPID/ClientID</th>
                <th>Shares Applied</th>
                <th>Shares Allotted</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>ANISH KUMAR</td>
                <td>APP987654</td>
                <td>1208160012345678</td>
                <td>1200</td>
                <td>1200</td>
              </tr>
            </tbody>
          </table>
        </div>
      </body>
    </html>
  `;

  const sampleHtmlTablePartial = `
    <html>
      <body>
        <div class="resultsec">
          <table class="table table-bordered">
            <thead>
              <tr>
                <th>Name</th>
                <th>App No</th>
                <th>DP ID</th>
                <th>Applied</th>
                <th>Allotted</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>ANISH KUMAR</td>
                <td>APP987654</td>
                <td>IN30012312345678</td>
                <td>2000</td>
                <td>1000</td>
              </tr>
            </tbody>
          </table>
        </div>
      </body>
    </html>
  `;

  const sampleHtmlTableNotAllotted = `
    <html>
      <body>
        <div class="resultsec">
          <table class="table table-bordered">
            <thead>
              <tr>
                <th>Name</th>
                <th>App No</th>
                <th>DP ID</th>
                <th>Applied</th>
                <th>Allotted</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>ANISH KUMAR</td>
                <td>APP987654</td>
                <td>1208160012345678</td>
                <td>1000</td>
                <td>0</td>
              </tr>
            </tbody>
          </table>
        </div>
      </body>
    </html>
  `;

  const sampleHtmlNotFound = `
    <html>
      <body>
        <form name="display_application" action="display_application.php">
          <input type="hidden" name="csrf_token" value="abc123token" />
        </form>
        <div class="fullwidth">
          <div class="fullwidth"></div>
        </div>
      </body>
    </html>
  `;

  const sampleDropdownHtml = `
    <select name="company" id="company">
      <option value="">Select Company</option>
      <option value="3418">ACETECH E-COMMERCE LIMITED</option>
      <option value="4175">AEGEUS TECHNOLOGIES LIMITED</option>
      <option value="3460">HIGHNESS MICROELECTRONICS LIMITED</option>
    </select>
  `;

  beforeEach(() => {
    jest.restoreAllMocks();
    adapter = new SkylineRegistrarAdapter();
  });

  it('1. should parse company options from HTML select dropdown', () => {
    const options = adapter.parseCompanyOptions(sampleDropdownHtml);
    expect(options).toHaveLength(3);
    expect(options[0]).toEqual({
      code: '3418',
      name: 'ACETECH E-COMMERCE LIMITED',
    });
    expect(options[1]).toEqual({
      code: '4175',
      name: 'AEGEUS TECHNOLOGIES LIMITED',
    });
    expect(options[2]).toEqual({
      code: '3460',
      name: 'HIGHNESS MICROELECTRONICS LIMITED',
    });
  });

  it('2. should normalize ALLOTTED result from table HTML', () => {
    const result = adapter.parseAllotmentResultHtml(
      sampleHtmlTableAllotted,
      new Date(),
    );
    expect(result.status).toBe(AllotmentStatus.ALLOTTED);
    expect(result.sharesApplied).toBe(1200);
    expect(result.sharesAllotted).toBe(1200);
    expect(result.applicantName).toBe('ANISH KUMAR');
    expect(result.rawResponseRef).toBe('APP987654');
    expect(result.sourceCode).toBe('SKYLINE');
  });

  it('3. should normalize PARTIALLY_ALLOTTED result from table HTML', () => {
    const result = adapter.parseAllotmentResultHtml(
      sampleHtmlTablePartial,
      new Date(),
    );
    expect(result.status).toBe(AllotmentStatus.PARTIALLY_ALLOTTED);
    expect(result.sharesApplied).toBe(2000);
    expect(result.sharesAllotted).toBe(1000);
    expect(result.applicantName).toBe('ANISH KUMAR');
  });

  it('4. should normalize NOT_ALLOTTED result from table HTML', () => {
    const result = adapter.parseAllotmentResultHtml(
      sampleHtmlTableNotAllotted,
      new Date(),
    );
    expect(result.status).toBe(AllotmentStatus.NOT_ALLOTTED);
    expect(result.sharesApplied).toBe(1000);
    expect(result.sharesAllotted).toBe(0);
  });

  it('5. should normalize empty result HTML to APPLICATION_NOT_FOUND', () => {
    const result = adapter.parseAllotmentResultHtml(
      sampleHtmlNotFound,
      new Date(),
    );
    expect(result.status).toBe(AllotmentStatus.APPLICATION_NOT_FOUND);
    expect(result.sourceCode).toBe('SKYLINE');
  });

  it('6. should execute 2-step checkAllotment flow and return result', async () => {
    let callCount = 0;
    jest.spyOn(global, 'fetch').mockImplementation(() => {
      callCount++;
      if (callCount === 1) {
        // Step 1: CSRF & Session init
        return Promise.resolve({
          ok: true,
          status: 200,
          statusText: 'OK',
          headers: new Headers({ 'set-cookie': 'PHPSESSID=dummy123; path=/' }),
          text: async () =>
            `<input type="hidden" name="csrf_token" value="test-token-123" />`,
        } as Response);
      }
      // Step 2: Search submission
      return Promise.resolve({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        text: async () => sampleHtmlTableAllotted,
      } as Response);
    });

    const result = await adapter.checkAllotment(mockRequest);
    expect(result.status).toBe(AllotmentStatus.ALLOTTED);
    expect(result.sharesAllotted).toBe(1200);
    expect(result.applicantName).toBe('ANISH KUMAR');
  });

  it('7. should handle HTTP 429 rate limit safely', async () => {
    jest.spyOn(global, 'fetch').mockImplementation(() =>
      Promise.resolve({
        ok: false,
        status: 429,
        statusText: 'Too Many Requests',
        headers: new Headers(),
        text: async () => 'Rate limit exceeded',
      } as Response),
    );

    const result = await adapter.checkAllotment(mockRequest);
    expect(result.status).toBe(AllotmentStatus.RATE_LIMITED);
    expect(result.sourceCode).toBe('SKYLINE');
  });

  it('8. should handle HTTP 500 / upstream network errors gracefully', async () => {
    jest.spyOn(global, 'fetch').mockImplementation(() =>
      Promise.resolve({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        headers: new Headers(),
        text: async () => 'Error',
      } as Response),
    );

    const result = await adapter.checkAllotment(mockRequest);
    expect(result.status).toBe(AllotmentStatus.SOURCE_UNAVAILABLE);
  });

  it('9. should resolve company code via fuzzy matching against active company list', async () => {
    jest.spyOn(global, 'fetch').mockImplementation(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers(),
        text: async () => sampleDropdownHtml,
      } as Response),
    );

    const resolved = await adapter.resolveRegistrarIpoCode({
      ...mockRequest,
      registrarIpoCode: undefined,
      companyName: 'ACETECH E-COMMERCE LIMITED',
    });

    expect(resolved).toBe('3418');
  });

  it('10. should support PAN, APPLICATION_NUMBER, and DP_CLIENT_ID identifier types', () => {
    expect(adapter.supportsIdentifier(AllotmentIdentifierType.PAN)).toBe(true);
    expect(
      adapter.supportsIdentifier(AllotmentIdentifierType.APPLICATION_NUMBER),
    ).toBe(true);
    expect(
      adapter.supportsIdentifier(AllotmentIdentifierType.DP_CLIENT_ID),
    ).toBe(true);
  });

  it('11. should fail fast with RATE_LIMITED or SOURCE_UNAVAILABLE if Step-1 CSRF init returns 429 or 403', async () => {
    const spy = jest.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 429,
      headers: new Headers(),
      text: async () => 'Too Many Requests',
    } as unknown as Response);

    const res429 = await adapter.checkAllotment(mockRequest);
    expect(res429.status).toBe(AllotmentStatus.RATE_LIMITED);
    expect(spy).toHaveBeenCalledTimes(1);

    spy.mockResolvedValueOnce({
      ok: false,
      status: 403,
      headers: new Headers(),
      text: async () => 'Forbidden',
    } as unknown as Response);

    const res403 = await adapter.checkAllotment(mockRequest);
    expect(res403.status).toBe(AllotmentStatus.SOURCE_UNAVAILABLE);
    expect(res403.errorMessage).toContain('403');
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('12. should fail over full 2-step Skyline check to SKYLINE_FALLBACK_BASE_URL when primary returns 403', async () => {
    process.env.SKYLINE_FALLBACK_BASE_URL =
      'https://registrar-proxy.ipovault.workers.dev/skyline';
    process.env.REGISTRAR_PROXY_TOKEN = 'shared-reg-tok';

    const calls: Array<{ url: string; token?: string }> = [];
    jest
      .spyOn(global, 'fetch')
      .mockImplementation((url: unknown, init?: RequestInit) => {
        const headers = (init?.headers || {}) as Record<string, string>;
        const urlStr = String(url);
        calls.push({ url: urlStr, token: headers['x-proxy-token'] });

        if (urlStr.startsWith('https://www.skylinerta.com')) {
          return Promise.resolve({
            ok: false,
            status: 403,
            headers: new Headers(),
            text: async () => 'Forbidden',
          } as unknown as Response);
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          headers: new Headers(),
          text: async () => sampleHtmlTableAllotted,
        } as unknown as Response);
      });

    try {
      const res = await adapter.checkAllotment(mockRequest);
      expect(res.status).toBe(AllotmentStatus.ALLOTTED);
      expect(calls).toEqual([
        {
          url: 'https://www.skylinerta.com/display_application.php',
          token: undefined,
        },
        {
          url: 'https://registrar-proxy.ipovault.workers.dev/skyline/display_application.php',
          token: 'shared-reg-tok',
        },
        {
          url: 'https://registrar-proxy.ipovault.workers.dev/skyline/display_application.php',
          token: 'shared-reg-tok',
        },
      ]);
    } finally {
      delete process.env.SKYLINE_FALLBACK_BASE_URL;
      delete process.env.REGISTRAR_PROXY_TOKEN;
    }
  });

  it('12. classifies pre-declaration and CSRF/session messages safely without false APPLICATION_NOT_FOUND and cools down force refreshes', async () => {
    const preDecl = adapter.parseAllotmentResultHtml(
      '<div>Allotment is not yet declared for this IPO.</div>',
      new Date(),
    );
    expect(preDecl.status).toBe(AllotmentStatus.NOT_YET_AVAILABLE);

    const csrfErr = adapter.parseAllotmentResultHtml(
      '<div>Invalid CSRF token. Please try again later.</div>',
      new Date(),
    );
    expect(csrfErr.status).toBe(AllotmentStatus.TEMPORARY_ERROR);

    let listFetches = 0;
    const baseTime = 1700000100000;
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(baseTime);
    jest.spyOn(global, 'fetch').mockImplementation(() => {
      listFetches++;
      return Promise.resolve({
        ok: true,
        status: 200,
        headers: new Headers(),
        text: async () =>
          '<select name="company"><option value="789">Cooldown IPO Ltd</option></select>',
      } as unknown as Response);
    });

    try {
      const code1 = await adapter.resolveRegistrarIpoCode({
        ipoId: 'sky-cool-1',
        companyName: 'Cooldown IPO Ltd',
        identifierType: AllotmentIdentifierType.PAN,
        identifierValue: 'ABCDE1234F',
        requireLiveActiveList: true,
      });
      const code2 = await adapter.resolveRegistrarIpoCode({
        ipoId: 'sky-cool-2',
        companyName: 'Cooldown IPO Ltd',
        identifierType: AllotmentIdentifierType.PAN,
        identifierValue: 'ABCDE1234F',
        requireLiveActiveList: true,
      });
      expect(code1).toBe('789');
      expect(code2).toBe('789');
      expect(listFetches).toBe(1);

      nowSpy.mockReturnValue(baseTime + 61_000);
      await adapter.resolveRegistrarIpoCode({
        ipoId: 'sky-cool-3',
        companyName: 'Cooldown IPO Ltd',
        identifierType: AllotmentIdentifierType.PAN,
        identifierValue: 'ABCDE1234F',
        requireLiveActiveList: true,
      });
      expect(listFetches).toBe(2);
    } finally {
      nowSpy.mockRestore();
    }
  });
});
