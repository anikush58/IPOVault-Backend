import { AllotmentIdentifierType, AllotmentStatus } from '../allotment.types';
import { PurvaRegistrarAdapter } from './purva-registrar.adapter';

describe('PurvaRegistrarAdapter Production Contract Tests', () => {
  let adapter: PurvaRegistrarAdapter;

  const mockRequest = {
    ipoId: '11111111-1111-1111-1111-111111111111',
    registrarIpoCode: '78',
    identifierType: AllotmentIdentifierType.PAN,
    identifierValue: 'ABCDE1234F',
    companyName: 'NCL RESEARCH & FIN SERV LTD',
  };

  const sampleHtmlTableAllotted = `
    <html>
      <body>
        <section class="ipo-query-section">
          <div class="results-section">
            <div class="results-table-wrapper">
              <table class="results-table">
                <thead>
                  <tr>
                    <th>Application No</th>
                    <th>Applicant Name</th>
                    <th>PAN</th>
                    <th>Shares Applied</th>
                    <th>Shares Allotted</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>APP987654</td>
                    <td>ANISH KUSHWAHA</td>
                    <td>ABCDE1234F</td>
                    <td>1000</td>
                    <td>1000</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </body>
    </html>
  `;

  const sampleHtmlTablePartial = `
    <html>
      <body>
        <section class="ipo-query-section">
          <div class="results-section">
            <div class="results-table-wrapper">
              <table class="results-table">
                <thead>
                  <tr>
                    <th>Application No</th>
                    <th>Investor Name</th>
                    <th>PAN</th>
                    <th>Shares Applied</th>
                    <th>Shares Allotted</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>APP987654</td>
                    <td>ANISH KUSHWAHA</td>
                    <td>ABCDE1234F</td>
                    <td>2000</td>
                    <td>1000</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </body>
    </html>
  `;

  const sampleHtmlTableNotAllotted = `
    <html>
      <body>
        <section class="ipo-query-section">
          <div class="results-section">
            <div class="results-table-wrapper">
              <table class="results-table">
                <thead>
                  <tr>
                    <th>Application No</th>
                    <th>Applicant Name</th>
                    <th>PAN</th>
                    <th>Shares Applied</th>
                    <th>Shares Allotted</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>APP987654</td>
                    <td>ANISH KUSHWAHA</td>
                    <td>ABCDE1234F</td>
                    <td>1000</td>
                    <td>0</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </body>
    </html>
  `;

  const sampleSelectHtml = `
    <div class="form-group">
      <label class="form-label">Select Company</label>
      <div class="form-select-wrapper">
        <select name="company_id" id="company_id" required>
          <option value="" selected disabled>Choose a company...</option>
          <option value="78">NCL Research &amp; Fin Serv Ltd</option>
          <option value="79">Manas Polymers and Energies Limited</option>
        </select>
      </div>
    </div>
  `;

  beforeEach(() => {
    adapter = new PurvaRegistrarAdapter();
  });

  describe('Metadata and Identifier Support', () => {
    it('should declare code PURVA and correct metadata', () => {
      expect(adapter.code).toBe('PURVA');
      expect(adapter.name).toBe('Purva Sharegistry');
      expect(adapter.defaultConcurrency).toBe(3);
    });

    it('should support PAN and APPLICATION_NUMBER identifiers', () => {
      expect(adapter.supportsIdentifier(AllotmentIdentifierType.PAN)).toBe(
        true,
      );
      expect(
        adapter.supportsIdentifier(AllotmentIdentifierType.APPLICATION_NUMBER),
      ).toBe(true);
    });

    it('should reject DP_CLIENT_ID identifier as unsupported', async () => {
      expect(
        adapter.supportsIdentifier(AllotmentIdentifierType.DP_CLIENT_ID),
      ).toBe(false);

      const result = await adapter.checkAllotment({
        ...mockRequest,
        identifierType: AllotmentIdentifierType.DP_CLIENT_ID,
        identifierValue: '1208160012345678',
      });

      expect(result.status).toBe(AllotmentStatus.UNSUPPORTED_IDENTIFIER);
    });
  });

  describe('parseCompanyOptions', () => {
    it('should parse company options from select element', () => {
      const companies = adapter.parseCompanyOptions(sampleSelectHtml);
      expect(companies).toHaveLength(2);
      expect(companies[0]).toEqual({
        code: '78',
        name: 'NCL Research &amp; Fin Serv Ltd',
      });
      expect(companies[1]).toEqual({
        code: '79',
        name: 'Manas Polymers and Energies Limited',
      });
    });

    it('should return empty array when no select is found', () => {
      expect(adapter.parseCompanyOptions('<div>no select</div>')).toEqual([]);
    });
  });

  describe('parseAllotmentResultHtml', () => {
    it('should parse ALLOTTED status and fields correctly', () => {
      const now = new Date();
      const result = adapter.parseAllotmentResultHtml(
        sampleHtmlTableAllotted,
        now,
      );

      expect(result.status).toBe(AllotmentStatus.ALLOTTED);
      expect(result.sharesApplied).toBe(1000);
      expect(result.sharesAllotted).toBe(1000);
      expect(result.applicantName).toBe('ANISH KUSHWAHA');
      expect(result.sourceCode).toBe('PURVA');
    });

    it('should parse PARTIALLY_ALLOTTED status correctly', () => {
      const now = new Date();
      const result = adapter.parseAllotmentResultHtml(
        sampleHtmlTablePartial,
        now,
      );

      expect(result.status).toBe(AllotmentStatus.PARTIALLY_ALLOTTED);
      expect(result.sharesApplied).toBe(2000);
      expect(result.sharesAllotted).toBe(1000);
    });

    it('should parse NOT_ALLOTTED status when allotted is 0', () => {
      const now = new Date();
      const result = adapter.parseAllotmentResultHtml(
        sampleHtmlTableNotAllotted,
        now,
      );

      expect(result.status).toBe(AllotmentStatus.NOT_ALLOTTED);
      expect(result.sharesApplied).toBe(1000);
      expect(result.sharesAllotted).toBe(0);
    });

    it('should return APPLICATION_NOT_FOUND when "no record found" message is present', () => {
      const now = new Date();
      const html =
        '<div class="notification-message"><strong>No record found. Please re-check.</strong></div>';
      const result = adapter.parseAllotmentResultHtml(html, now);
      expect(result.status).toBe(AllotmentStatus.APPLICATION_NOT_FOUND);
    });

    it('should return APPLICATION_NOT_FOUND when no table or results section is present', () => {
      const now = new Date();
      const html = '<html><body><div>Empty page</div></body></html>';
      const result = adapter.parseAllotmentResultHtml(html, now);
      expect(result.status).toBe(AllotmentStatus.APPLICATION_NOT_FOUND);
    });
  });

  describe('HTTP error & proxy hardening', () => {
    afterEach(() => {
      delete process.env.PURVA_BASE_URL;
      delete process.env.PURVA_PROXY_TOKEN;
    });

    it('should fail fast on Step-1 429 or 403 and forward x-proxy-token to PURVA_BASE_URL', async () => {
      const spy = jest.spyOn(global, 'fetch').mockResolvedValueOnce({
        ok: false,
        status: 429,
        headers: new Headers(),
        text: async () => 'Too Many Requests',
      } as unknown as Response);

      const res429 = await adapter.checkAllotment(mockRequest);
      expect(res429.status).toBe(AllotmentStatus.RATE_LIMITED);
      expect(spy).toHaveBeenCalledTimes(1);

      process.env.PURVA_BASE_URL = 'https://purva-proxy.ipovault.workers.dev/';
      process.env.PURVA_PROXY_TOKEN = 'purva-secret';

      const tokens: Array<string | undefined> = [];
      spy.mockImplementation((_url: unknown, init?: RequestInit) => {
        const headers = (init?.headers || {}) as Record<string, string>;
        tokens.push(headers['x-proxy-token']);
        if (!init?.method || init.method === 'GET') {
          return Promise.resolve({
            ok: true,
            status: 200,
            headers: new Headers({ 'set-cookie': 'csrftoken=abc; Path=/' }),
            text: async () =>
              '<input type="hidden" name="csrfmiddlewaretoken" value="tok123" />',
          } as unknown as Response);
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          headers: new Headers(),
          text: async () => sampleHtmlTableAllotted,
        } as unknown as Response);
      });

      const resOk = await adapter.checkAllotment(mockRequest);
      expect(resOk.status).toBe(AllotmentStatus.ALLOTTED);
      expect(tokens).toEqual(['purva-secret', 'purva-secret']);
    });

    it('should fail over Purva lookup to direct origin when PURVA_BASE_URL returns 429', async () => {
      process.env.PURVA_BASE_URL = 'https://purva-proxy.ipovault.workers.dev';
      process.env.PURVA_PROXY_TOKEN = 'purva-secret';

      const urls: string[] = [];
      jest
        .spyOn(global, 'fetch')
        .mockImplementation((url: unknown, init?: RequestInit) => {
          const urlStr = String(url);
          urls.push(urlStr);
          if (urlStr.startsWith('https://purva-proxy.ipovault.workers.dev')) {
            return Promise.resolve({
              ok: false,
              status: 429,
              headers: new Headers(),
              text: async () => 'Too Many Requests',
            } as unknown as Response);
          }
          if (!init?.method || init.method === 'GET') {
            return Promise.resolve({
              ok: true,
              status: 200,
              headers: new Headers(),
              text: async () =>
                '<input type="hidden" name="csrfmiddlewaretoken" value="tok" />',
            } as unknown as Response);
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            headers: new Headers(),
            text: async () => sampleHtmlTableAllotted,
          } as unknown as Response);
        });

      const res = await adapter.checkAllotment(mockRequest);
      expect(res.status).toBe(AllotmentStatus.ALLOTTED);
      expect(urls).toEqual([
        'https://purva-proxy.ipovault.workers.dev/investor-service/ipo-query',
        'https://www.purvashare.com/investor-service/ipo-query',
        'https://www.purvashare.com/investor-service/ipo-query',
      ]);
    });

    it('classifies pre-declaration HTML, error processing messages, and base64 CSRF/awaiting cookies without false APPLICATION_NOT_FOUND', async () => {
      const notDeclared = adapter.parseAllotmentResultHtml(
        '<div class="notice">Result is not yet declared.</div>',
        new Date(),
      );
      expect(notDeclared.status).toBe(AllotmentStatus.NOT_YET_AVAILABLE);

      const errorProc = adapter.parseAllotmentResultHtml(
        '<div class="notice">Error processing your request.</div>',
        new Date(),
      );
      expect(errorProc.status).toBe(AllotmentStatus.TEMPORARY_ERROR);

      const csrfCookie = Buffer.from('Invalid CSRF verification failed').toString(
        'base64',
      );
      const fetchSpy = jest
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers(),
          text: async () =>
            '<input type="hidden" name="csrfmiddlewaretoken" value="tok" />',
        } as unknown as Response)
        .mockResolvedValueOnce({
          ok: false,
          status: 302,
          headers: new Headers({
            location: '/investor-service/ipo-query',
            'set-cookie': `messages=${csrfCookie}; Path=/`,
          }),
          text: async () => '',
        } as unknown as Response);

      try {
        const cookieRes = await adapter.checkAllotment({
          ipoId: 'purva-cookie-csrf',
          registrarIpoCode: '79',
          identifierType: AllotmentIdentifierType.PAN,
          identifierValue: 'ABCDE1234F',
        });
        expect(cookieRes.status).toBe(AllotmentStatus.TEMPORARY_ERROR);
      } finally {
        fetchSpy.mockRestore();
      }
    });
  });
});
