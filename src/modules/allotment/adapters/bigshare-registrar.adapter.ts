import { Injectable, Logger, Optional } from '@nestjs/common';
import {
  AllotmentIdentifierType,
  AllotmentStatus,
  CategoryAllotmentResult,
  CheckAllotmentRequest,
  NormalizedAllotmentResult,
} from '../allotment.types';
import { maskIdentifier } from '../allotment.utils';
import { BaseRegistrarAdapter } from './base-registrar.adapter';
import { matchRegistrarCompany } from '../allotment.matching';
import {
  mapRegistrarCategory,
  deduplicateCategoryRecords,
  deriveOverallAllotment,
} from '../allotment-category.utils';
import { RedisService } from '../../../redis/redis.service';

const BIGSHARE_REDIS_COMPANY_LIST_KEY = 'registrar:companies:BIGSHARE';
const BIGSHARE_COMPANY_LIST_TTL_MS = 210_000;

export interface BigshareCompanyOption {
  code: string;
  name: string;
  serverUrl?: string;
  captchaDetected?: boolean;
}

const DEFAULT_BIGSHARE_SERVERS = [
  'https://ipo1.bigshareonline.com',
  'https://ipo.bigshareonline.com',
  'https://ipo2.bigshareonline.com',
];

@Injectable()
export class BigshareRegistrarAdapter extends BaseRegistrarAdapter {
  readonly code = 'BIGSHARE';
  readonly name = 'Bigshare Services';
  override readonly defaultConcurrency = 1;
  readonly supportedIdentifiers = new Set<AllotmentIdentifierType>([
    AllotmentIdentifierType.PAN,
    AllotmentIdentifierType.APPLICATION_NUMBER,
    AllotmentIdentifierType.DP_CLIENT_ID,
  ]);

  private readonly logger = new Logger(BigshareRegistrarAdapter.name);

  // Cached company list with 3.5-minute TTL
  private cachedCompanies: BigshareCompanyOption[] | null = null;
  private cacheExpiry: number = 0;
  private serverCaptchaMap = new Map<string, boolean>();

  constructor(@Optional() private readonly redisService?: RedisService) {
    super();
  }

  async checkAllotment(
    request: CheckAllotmentRequest,
  ): Promise<NormalizedAllotmentResult> {
    const masked = maskIdentifier(
      request.identifierValue,
      request.identifierType,
    );
    this.logger.log(
      `Checking Bigshare allotment for IPO ${request.ipoId} (Identifier: ${masked})`,
    );

    if (!this.supportsIdentifier(request.identifierType)) {
      return this.createErrorResult(
        request,
        AllotmentStatus.UNSUPPORTED_IDENTIFIER,
        `Identifier type ${request.identifierType} is not supported by Bigshare Services`,
      );
    }

    let companyCode = request.registrarIpoCode?.trim();
    if (
      companyCode &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        companyCode,
      )
    ) {
      companyCode = undefined;
    }

    let targetServerUrl: string | undefined;

    if (!companyCode) {
      const resolved = await this.resolveRegistrarIpoCode(request);
      if (typeof resolved !== 'string') {
        return resolved;
      }
      companyCode = resolved;
      request.registrarIpoCode = companyCode;
    }

    // Look up known server for this company if available in cache
    if (this.cachedCompanies) {
      const found = this.cachedCompanies.find((c) => c.code === companyCode);
      if (found?.serverUrl) {
        targetServerUrl = found.serverUrl;
      }
    }

    try {
      return await this.queryBigshare(request, companyCode, targetServerUrl);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Bigshare fetch failure for ${masked}: ${msg}`);

      if (msg.includes('429')) {
        return this.createErrorResult(
          request,
          AllotmentStatus.RATE_LIMITED,
          `Bigshare rate limit encountered`,
        );
      }

      return this.createErrorResult(
        request,
        AllotmentStatus.SOURCE_UNAVAILABLE,
        `Bigshare service unavailable: ${msg}`,
      );
    }
  }

  /**
   * Resolves the company ID for Bigshare Services using fuzzy matching across servers.
   */
  async resolveRegistrarIpoCode(
    request: CheckAllotmentRequest,
  ): Promise<string | NormalizedAllotmentResult> {
    const checkedAt = new Date();
    try {
      const forceRefresh = this.getEffectiveForceRefresh(
        Boolean(request.requireLiveActiveList && !request.skipForceRefresh),
        Boolean(this.cachedCompanies && this.cachedCompanies.length > 0),
        request.skipForceRefresh === false,
      );
      const companies = await this.fetchCompanyList(forceRefresh, request);
      if (!companies || companies.length === 0) {
        return this.createErrorResult(
          request,
          AllotmentStatus.REGISTRAR_UNRESOLVED,
          'No active IPO issues found on Bigshare Services',
        );
      }

      return matchRegistrarCompany(
        companies,
        request,
        this.code,
        this.name,
        checkedAt,
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('429')) {
        return this.createErrorResult(
          request,
          AllotmentStatus.RATE_LIMITED,
          `Bigshare company list rate limited: ${msg}`,
        );
      }
      return this.createErrorResult(
        request,
        AllotmentStatus.SOURCE_UNAVAILABLE,
        `Failed to discover active issues from Bigshare Services: ${msg}`,
      );
    }
  }

  /**
   * Fetches and parses active company lists and detects CAPTCHA state across Bigshare server pool.
   */
  async fetchCompanyList(
    forceRefresh = false,
    request?: Pick<CheckAllotmentRequest, 'stickySessionId' | 'retryAttempt'>,
  ): Promise<BigshareCompanyOption[]> {
    const now = Date.now();
    if (!forceRefresh && this.cachedCompanies && this.cacheExpiry > now) {
      return this.cachedCompanies;
    }

    if (!forceRefresh && this.redisService?.isAvailable()) {
      const redisCached = await this.redisService.getJson<
        BigshareCompanyOption[]
      >(BIGSHARE_REDIS_COMPANY_LIST_KEY);
      if (Array.isArray(redisCached) && redisCached.length > 0) {
        this.cachedCompanies = redisCached;
        this.cacheExpiry = now + BIGSHARE_COMPANY_LIST_TTL_MS;
        for (const opt of redisCached) {
          if (opt.serverUrl && opt.captchaDetected !== undefined) {
            this.serverCaptchaMap.set(opt.serverUrl, opt.captchaDetected);
          }
        }
        return redisCached;
      }
    }

    const configuredBase = process.env.BIGSHARE_BASE_URL?.trim().replace(
      /\/+$/,
      '',
    );
    const servers = configuredBase
      ? [configuredBase, ...DEFAULT_BIGSHARE_SERVERS]
      : DEFAULT_BIGSHARE_SERVERS;

    const allOptionsMap = new Map<string, BigshareCompanyOption>();
    let hadSuccessfulResponse = false;
    let sawRateLimit = false;
    let lastHttpStatus: number | undefined;
    let lastError: Error | undefined;

    for (const server of servers) {
      try {
        const dispatcher = this.createStickyDispatcher(request);

        const response = await this.fetchWithRetry(
          `${server}/ipo_status.html`,
          {
            method: 'GET',
            dispatcher,
            timeoutMs: 6000,
            maxRetries: 1,
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              Accept:
                'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
              Referer: `${server}/`,
              ...this.buildProxyHeaders(
                server,
                configuredBase,
                process.env.BIGSHARE_PROXY_TOKEN,
              ),
            },
          },
        );

        if (!response.ok) {
          lastHttpStatus = response.status;
          if (response.status === 429) {
            sawRateLimit = true;
          }
          this.logger.warn(
            `Bigshare server ${server} returned HTTP ${response.status} for company list`,
          );
          continue;
        }

        hadSuccessfulResponse = true;
        const html = await response.text();
        const hasCaptcha =
          /<img[^>]+(?:captcha|CaptchaImage)[^>]*>/i.test(html) ||
          /<input[^>]+(?:name|id)=["'](?:captcha|txtCaptcha)["']/i.test(html) ||
          /CAPTCHA_DETECTED/i.test(html);

        this.serverCaptchaMap.set(server, hasCaptcha);

        const options = this.parseCompanyOptions(html, server);
        for (const opt of options) {
          opt.captchaDetected = hasCaptcha;
          if (!allOptionsMap.has(opt.code)) {
            allOptionsMap.set(opt.code, opt);
          }
        }

        if (configuredBase && server === configuredBase && options.length > 0) {
          break;
        }
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        this.logger.warn(
          `Failed to fetch company list from Bigshare server ${server}: ${lastError.message}`,
        );
      }
    }

    const companies = Array.from(allOptionsMap.values());

    if (!hadSuccessfulResponse && companies.length === 0) {
      if (sawRateLimit) {
        throw new Error('Bigshare company list returned HTTP 429 rate limit');
      }
      if (lastHttpStatus !== undefined) {
        throw new Error(
          `Bigshare company list servers returned HTTP ${lastHttpStatus}`,
        );
      }
      if (lastError) {
        throw lastError;
      }
    }

    if (companies.length > 0) {
      this.cachedCompanies = companies;
      this.cacheExpiry = Date.now() + BIGSHARE_COMPANY_LIST_TTL_MS; // 3.5 min TTL (3-4 min window to prevent per-IPO HTTP flood)
      this.markLiveCompanyListFetched();
      if (this.redisService?.isAvailable()) {
        void this.redisService.setJson(
          BIGSHARE_REDIS_COMPANY_LIST_KEY,
          companies,
          BIGSHARE_COMPANY_LIST_TTL_MS,
        );
      }
    }

    return companies;
  }

  parseCompanyOptions(
    html: string,
    serverUrl?: string,
  ): BigshareCompanyOption[] {
    const options: BigshareCompanyOption[] = [];
    const selectMatch =
      html.match(
        /<select[^>]+(?:id|name)=["'](?:Company|ddlCompany|company_id)["'][\s\S]*?<\/select>/i,
      ) || html.match(/<select[\s\S]*?<\/select>/i);
    if (!selectMatch) return options;

    const regex = /<option\s+value=["']([^"']*)["'][^>]*>([^<]+)<\/option>/gi;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(selectMatch[0])) !== null) {
      const code = m[1]?.trim();
      const name = m[2]?.trim();
      if (
        code &&
        code !== '0' &&
        code !== '' &&
        !code.toLowerCase().includes('select') &&
        !code.toLowerCase().includes('choose') &&
        !name.toLowerCase().includes('select company')
      ) {
        options.push({ code, name, serverUrl });
      }
    }

    return options;
  }

  private async queryBigshare(
    request: CheckAllotmentRequest,
    companyCode: string,
    targetServerUrl?: string,
  ): Promise<NormalizedAllotmentResult> {
    const configuredBase = process.env.BIGSHARE_BASE_URL?.trim().replace(
      /\/+$/,
      '',
    );
    const configuredFallback =
      process.env.BIGSHARE_FALLBACK_BASE_URL?.trim().replace(/\/+$/, '');
    const primaryServer = (
      targetServerUrl ||
      configuredBase ||
      'https://ipo1.bigshareonline.com'
    ).replace(/\/+$/, '');
    const fallbackServer =
      configuredFallback ||
      (configuredBase && primaryServer === configuredBase
        ? 'https://ipo1.bigshareonline.com'
        : undefined);

    return this.executeWithBaseFallback(
      [primaryServer, fallbackServer],
      (serverUrl) =>
        this.executeBigshareQuery(
          request,
          companyCode,
          serverUrl,
          configuredBase || configuredFallback,
        ),
      (res) => this.isFailoverResult(res),
      (failedBase, nextBase, reason) => {
        this.logger.warn(
          `[REGISTRAR_ALERT:FAILOVER] Bigshare lookup failed on ${failedBase} (${reason}); failing over to ${nextBase}`,
        );
      },
    );
  }

  private async executeBigshareQuery(
    request: CheckAllotmentRequest,
    companyCode: string,
    serverUrl: string,
    proxyConfiguredBase?: string,
  ): Promise<NormalizedAllotmentResult> {
    const checkedAt = new Date();
    const pageUrl = `${serverUrl}/ipo_status.html`;
    const fetchUrl = `${serverUrl}/Data.aspx/FetchIpodetails`;

    const val = request.identifierValue.trim();

    // Check cached CAPTCHA state for target server
    if (this.serverCaptchaMap.get(serverUrl) === true) {
      return this.createErrorResult(
        request,
        AllotmentStatus.CAPTCHA_REQUIRED,
        'Bigshare CAPTCHA is active; user manual verification required',
      );
    }

    // Determine selection type and field mappings
    const isPan = request.identifierType === AllotmentIdentifierType.PAN;
    const isAppNo =
      request.identifierType === AllotmentIdentifierType.APPLICATION_NUMBER;

    const payload = {
      Applicationno: isAppNo ? val : '',
      Company: String(companyCode),
      SelectionType: isPan ? 'PN' : isAppNo ? 'AP' : 'BN',
      PanNo: isPan ? val.toUpperCase() : '',
      txtcsdl: !isPan && !isAppNo ? val : '',
      txtDPID: '',
      txtClId: '',
      ddlType: '0',
      lang: 'en',
    };

    // Politeness delay between sequential items
    await new Promise((resolve) => setTimeout(resolve, 150));

    const dispatcher = this.createStickyDispatcher(request);
    const postResponse = await this.fetchWithRetry(fetchUrl, {
      method: 'POST',
      dispatcher,
      timeoutMs: 8000,
      maxRetries: 1,
      retryDelayMs: 400,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'application/json, text/javascript, */*; q=0.01',
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
        Origin: serverUrl,
        Referer: pageUrl,
        ...this.buildProxyHeaders(
          serverUrl,
          proxyConfiguredBase,
          process.env.BIGSHARE_PROXY_TOKEN,
        ),
      },
      body: JSON.stringify(payload),
    });

    if (postResponse.status === 429) {
      return this.createErrorResult(
        request,
        AllotmentStatus.RATE_LIMITED,
        'Bigshare rate limit encountered',
      );
    }

    if (!postResponse.ok) {
      throw new Error(`Bigshare lookup returned HTTP ${postResponse.status}`);
    }

    const resultText = await postResponse.text();
    return this.parseAllotmentResult(resultText, request, checkedAt);
  }

  parseAllotmentResult(
    text: string,
    _request: CheckAllotmentRequest,
    checkedAt: Date,
  ): NormalizedAllotmentResult {
    try {
      const json = JSON.parse(text);
      const comp = json?.d || json;

      if (comp) {
        if (comp.Status === 'RATELIMIT') {
          return {
            status: AllotmentStatus.RATE_LIMITED,
            sourceCode: this.code,
            checkedAt,
            sharesAllotted: 0,
            sharesApplied: 0,
            errorMessage: comp.Message || 'Bigshare rate limit encountered',
          };
        }

        if (comp.Status === 'WARMING') {
          return {
            status: AllotmentStatus.SOURCE_UNAVAILABLE,
            sourceCode: this.code,
            checkedAt,
            sharesAllotted: 0,
            sharesApplied: 0,
            errorMessage: comp.Message || 'Bigshare service warming up',
          };
        }

        const dpidStr = String(comp.DPID || '').toLowerCase();
        const msgStr = String(comp.Message || '').toLowerCase();

        const classifiedComp = this.classifyAllotmentTextStatus(
          `${comp.DPID || ''} ${comp.Message || ''}`,
        );
        if (classifiedComp) {
          return {
            status: classifiedComp,
            sourceCode: this.code,
            checkedAt,
            errorMessage:
              String(comp.Message || comp.DPID || '').trim() || undefined,
          };
        }

        if (
          comp.Status === 'NOTFOUND' ||
          dpidStr.includes('no data found') ||
          dpidStr.includes('no record') ||
          dpidStr.includes('valid pan') ||
          dpidStr.includes('valid application') ||
          dpidStr.includes('valid beneficiary') ||
          dpidStr.includes('valid clid') ||
          dpidStr.includes('valid dpid') ||
          msgStr.includes('no data found') ||
          msgStr.includes('no record')
        ) {
          return {
            status: AllotmentStatus.APPLICATION_NOT_FOUND,
            sourceCode: this.code,
            checkedAt,
            sharesAllotted: 0,
            sharesApplied: 0,
          };
        }

        const applicantName =
          comp.Name?.trim() ||
          comp.NAME?.trim() ||
          comp.ApplicantName?.trim() ||
          comp.InvestorName?.trim() ||
          undefined;

        const allottedRaw =
          comp.ALLOTED !== undefined
            ? String(comp.ALLOTED).trim()
            : comp.ALLOTTED !== undefined
              ? String(comp.ALLOTTED).trim()
              : comp.Alloted !== undefined
                ? String(comp.Alloted).trim()
                : comp.Allotted !== undefined
                  ? String(comp.Allotted).trim()
                  : comp.SharesAllotted !== undefined
                    ? String(comp.SharesAllotted).trim()
                    : comp.shares_allotted !== undefined
                      ? String(comp.shares_allotted).trim()
                      : '';

        const appliedRaw =
          comp.APPLIED !== undefined
            ? String(comp.APPLIED).trim()
            : comp.Applied !== undefined
              ? String(comp.Applied).trim()
              : comp.SharesApplied !== undefined
                ? String(comp.SharesApplied).trim()
                : comp.shares_applied !== undefined
                  ? String(comp.shares_applied).trim()
                  : '';

        const sharesAllotted = parseInt(allottedRaw, 10);
        const sharesApplied = parseInt(appliedRaw, 10);

        // Check if multiple records returned in comp.Records
        if (Array.isArray(comp.Records) && comp.Records.length > 0) {
          const catResults: CategoryAllotmentResult[] = [];
          for (const rec of comp.Records) {
            if (!rec || typeof rec !== 'object') {
              continue;
            }
            const recAllotted = this.parseShareCount(
              rec.ALLOTED ?? rec.ALLOTTED ?? rec.Alloted ?? rec.Allotted,
            );
            const recApplied = this.parseShareCount(rec.APPLIED ?? rec.Applied);
            const rawCat =
              rec.Category ??
              rec.CATEGORY ??
              rec.category ??
              rec.Cat ??
              rec.CAT_DESC;
            const rawCatStr =
              rawCat !== undefined && rawCat !== null
                ? String(rawCat).trim()
                : undefined;
            const canonicalCat = mapRegistrarCategory(rawCatStr);
            const appNo =
              rec.AppNo ?? rec.APPNO ?? rec.appno ?? rec.application_no;

            const isAllotted = !isNaN(recAllotted) && recAllotted > 0;
            catResults.push({
              category: canonicalCat,
              rawCategory: rawCatStr,
              status: isAllotted
                ? AllotmentStatus.ALLOTTED
                : AllotmentStatus.NOT_ALLOTTED,
              sharesAllotted: !isNaN(recAllotted) ? recAllotted : 0,
              sharesApplied: !isNaN(recApplied) ? recApplied : 0,
              applicationNumber: appNo ? String(appNo).trim() : undefined,
            });
          }

          if (catResults.length > 0) {
            const deduped = deduplicateCategoryRecords(catResults);
            const overall = deriveOverallAllotment(deduped);
            const firstRec = comp.Records.find(
              (r: unknown) => r && typeof r === 'object',
            ) as Record<string, unknown> | undefined;

            return {
              status: overall.status,
              sharesAllotted: overall.sharesAllotted,
              sharesApplied: overall.sharesApplied,
              applicantName:
                (typeof firstRec?.Name === 'string' && firstRec.Name.trim()) ||
                (typeof firstRec?.NAME === 'string' && firstRec.NAME.trim()) ||
                applicantName,
              sourceCode: this.code,
              checkedAt,
              categoryResults: deduped,
            };
          }
        }

        const rawCat =
          comp.Category ??
          comp.CATEGORY ??
          comp.category ??
          comp.Cat ??
          comp.CAT_DESC;
        const rawCatStr =
          rawCat !== undefined && rawCat !== null
            ? String(rawCat).trim()
            : undefined;
        const canonicalCat = mapRegistrarCategory(rawCatStr);
        const singleCatResult: CategoryAllotmentResult = {
          category: canonicalCat,
          rawCategory: rawCatStr,
          status:
            !isNaN(sharesAllotted) && sharesAllotted > 0
              ? AllotmentStatus.ALLOTTED
              : AllotmentStatus.NOT_ALLOTTED,
          sharesAllotted: !isNaN(sharesAllotted) ? sharesAllotted : 0,
          sharesApplied: !isNaN(sharesApplied) ? sharesApplied : 0,
        };

        if (!isNaN(sharesAllotted) && sharesAllotted > 0) {
          return {
            status: AllotmentStatus.ALLOTTED,
            sourceCode: this.code,
            checkedAt,
            applicantName,
            sharesAllotted,
            sharesApplied: !isNaN(sharesApplied) ? sharesApplied : 0,
            categoryResults: [singleCatResult],
          };
        }

        if (!isNaN(sharesAllotted) && sharesAllotted === 0) {
          return {
            status: AllotmentStatus.NOT_ALLOTTED,
            sourceCode: this.code,
            checkedAt,
            applicantName,
            sharesAllotted: 0,
            sharesApplied: !isNaN(sharesApplied) ? sharesApplied : 0,
            categoryResults: [singleCatResult],
          };
        }
      }
    } catch {
      // Fall through to text-based parsing if response wasn't JSON
    }

    const classifiedText = this.classifyAllotmentTextStatus(text);
    if (
      classifiedText === AllotmentStatus.NOT_YET_AVAILABLE ||
      classifiedText === AllotmentStatus.CAPTCHA_REQUIRED
    ) {
      return {
        status: classifiedText,
        sourceCode: this.code,
        checkedAt,
        errorMessage: `Bigshare portal returned ${classifiedText}`,
      };
    }

    const clean = text.toLowerCase();

    if (
      clean.includes('no record') ||
      clean.includes('not found') ||
      clean.includes('no data found') ||
      clean.includes('valid pan')
    ) {
      return {
        status: AllotmentStatus.APPLICATION_NOT_FOUND,
        sourceCode: this.code,
        checkedAt,
        sharesAllotted: 0,
        sharesApplied: 0,
      };
    }

    const allottedMatch = text.match(
      /(?:allotted|allotment\s*shares?|no\s*of\s*shares\s*allotted)[:\s]+([0-9]+)/i,
    );
    const appliedMatch = text.match(
      /(?:applied|shares\s*applied)[:\s]+([0-9]+)/i,
    );

    const sharesAllotted = allottedMatch ? parseInt(allottedMatch[1], 10) : 0;
    const sharesApplied = appliedMatch ? parseInt(appliedMatch[1], 10) : 0;

    if (sharesAllotted > 0) {
      return {
        status: AllotmentStatus.ALLOTTED,
        sourceCode: this.code,
        checkedAt,
        sharesAllotted,
        sharesApplied,
      };
    }

    if (clean.includes('allotted') || clean.includes('allotment')) {
      return {
        status: AllotmentStatus.NOT_ALLOTTED,
        sourceCode: this.code,
        checkedAt,
        sharesAllotted: 0,
        sharesApplied,
      };
    }

    if (/<(!doctype|html|head|body)\b/i.test(text)) {
      return {
        status: AllotmentStatus.SOURCE_RESPONSE_INVALID,
        sourceCode: this.code,
        checkedAt,
        errorMessage: 'Unexpected HTML response from Bigshare portal',
      };
    }

    if (classifiedText) {
      return {
        status: classifiedText,
        sourceCode: this.code,
        checkedAt,
        errorMessage: `Bigshare portal returned ${classifiedText}`,
      };
    }

    return {
      status: AllotmentStatus.SOURCE_RESPONSE_INVALID,
      sourceCode: this.code,
      checkedAt,
      errorMessage: 'Unrecognized response from Bigshare portal',
    };
  }
}
