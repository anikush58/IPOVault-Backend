import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Optional,
  Param,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';

import { sendConditionalJson } from '../../common/http/etag.util';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  IpoChangesQuery,
  ipoChangesQuerySchema,
  IpoCompareQuery,
  ipoCompareQuerySchema,
  IpoIdParam,
  ipoIdParamSchema,
  IpoLineageQuery,
  ipoLineageQuerySchema,
  IpoListQuery,
  ipoListQuerySchema,
  RefreshIpoDto,
  refreshIpoSchema,
  SmartRefreshIpoDto,
  smartRefreshIpoSchema,
  VerifyRefreshDto,
  verifyRefreshSchema,
} from './ipo.dto';
import { IpoService } from './ipo.service';
import { IpoSyncVersionService } from './ipo-sync-version.service';

@Controller('ipos')
export class IpoController {
  constructor(
    private readonly ipos: IpoService,
    @Optional() private readonly syncVersion?: IpoSyncVersionService,
  ) {}

  private async respondListWithEtag(
    query: IpoListQuery,
    req?: Request,
    res?: Response,
  ) {
    const payload = await this.ipos.list(query);
    if (req && res) {
      sendConditionalJson(req, res, payload);
      return undefined as unknown as typeof payload;
    }
    return payload;
  }

  private respondObjectWithEtag<T>(
    payload: T,
    req?: Request,
    res?: Response,
  ): T {
    if (req && res) {
      sendConditionalJson(req, res, { data: payload });
      return undefined as unknown as T;
    }
    return payload;
  }

  @Get()
  list(
    @Query(new ZodValidationPipe(ipoListQuerySchema)) query: IpoListQuery,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    return this.respondListWithEtag(query, req, res);
  }

  @Get('new-ipos')
  newIpos(
    @Query(new ZodValidationPipe(ipoListQuerySchema)) query: IpoListQuery,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    return this.respondListWithEtag(
      {
        ...query,
        publicationStatus: 'PUBLISHED',
        status: ['UPCOMING', 'OPEN', 'CLOSING_TODAY'],
      },
      req,
      res,
    );
  }

  @Get('upcoming')
  upcoming(
    @Query(new ZodValidationPipe(ipoListQuerySchema)) query: IpoListQuery,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    return this.respondListWithEtag({ ...query, status: 'UPCOMING' }, req, res);
  }

  @Get('open')
  open(
    @Query(new ZodValidationPipe(ipoListQuerySchema)) query: IpoListQuery,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    return this.respondListWithEtag({ ...query, status: 'OPEN' }, req, res);
  }

  @Get('closing-today')
  closingToday(
    @Query(new ZodValidationPipe(ipoListQuerySchema)) query: IpoListQuery,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    return this.respondListWithEtag(
      { ...query, status: 'CLOSING_TODAY' },
      req,
      res,
    );
  }

  @Get('closed')
  closed(
    @Query(new ZodValidationPipe(ipoListQuerySchema)) query: IpoListQuery,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    return this.respondListWithEtag({ ...query, status: 'CLOSED' }, req, res);
  }

  @Get('allotment-out')
  allotmentOut(
    @Query(new ZodValidationPipe(ipoListQuerySchema)) query: IpoListQuery,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    return this.respondListWithEtag(
      { ...query, status: 'ALLOTMENT_COMPLETED' },
      req,
      res,
    );
  }

  @Get('listed')
  listed(
    @Query(new ZodValidationPipe(ipoListQuerySchema)) query: IpoListQuery,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    return this.respondListWithEtag({ ...query, status: 'LISTED' }, req, res);
  }

  @Get('listing-soon')
  listingSoon(
    @Query(new ZodValidationPipe(ipoListQuerySchema)) query: IpoListQuery,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    return this.respondListWithEtag(
      { ...query, status: 'LISTING_PENDING' },
      req,
      res,
    );
  }

  /**
   * GET /ipos/sync-version
   *
   * Ultra-lightweight monotonic catalog version check so clients with local caches
   * can skip full catalog downloads unless something actually changed.
   */
  @Get('sync-version')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate')
  async getSyncVersion() {
    if (!this.syncVersion) {
      return {
        version: Date.now(),
        updatedAt: new Date().toISOString(),
      };
    }
    return this.syncVersion.getVersionState();
  }

  /**
   * GET /ipos/events
   *
   * Server-Sent Events (SSE) stream pushing instant catalog invalidation events
   * whenever an admin update, allotment confirmation, timeline tick, or IPO Guru sync occurs.
   */
  @Get('events')
  async streamEvents(@Req() req: Request, @Res() res: Response): Promise<void> {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const writeEvent = (eventName: string, data: unknown) => {
      if (res.writableEnded) return;
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    const initial = this.syncVersion
      ? await this.syncVersion.getVersionState()
      : { version: Date.now(), updatedAt: new Date().toISOString() };
    writeEvent('connected', initial);

    const unsubscribe = this.syncVersion
      ? this.syncVersion.subscribe((evt) => {
          writeEvent('ipo_updated', evt);
        })
      : () => {};

    const keepaliveTimer = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 25_000);
    if (typeof keepaliveTimer.unref === 'function') {
      keepaliveTimer.unref();
    }

    req.on('close', () => {
      clearInterval(keepaliveTimer);
      unsubscribe();
      if (!res.writableEnded) {
        res.end();
      }
    });
  }

  /**
   * GET /ipos/compare?ids=<id1>,<id2>
   *
   * Phase 26 — IPO Comparison API.
   * Read-only endpoint allowing side-by-side comparison of 2 to 5 canonical IPO records.
   */
  @Get('compare')
  async compare(
    @Query(new ZodValidationPipe(ipoCompareQuerySchema)) query: IpoCompareQuery,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    const payload = await this.ipos.compare(query);
    return this.respondObjectWithEtag(payload, req, res);
  }

  /**
   * GET /ipos/:id/analytics
   *
   * Phase 27 — IPO Analytics & Derived Metrics API.
   * Read-only endpoint exposing deterministic financial, term, issue-structure,
   * and lifecycle date metrics derived from canonical IPO data.
   */
  @Get(':id/analytics')
  async getAnalytics(
    @Param(new ZodValidationPipe(ipoIdParamSchema)) params: IpoIdParam,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    const payload = await this.ipos.getAnalytics(params.id);
    return this.respondObjectWithEtag(payload, req, res);
  }

  /**
   * GET /ipos/:id/gmp-history
   *
   * Phase 34.2 — Expose historical Grey Market Premium observations in chronological order.
   */
  @Get(':id/gmp-history')
  async getGmpHistory(
    @Param(new ZodValidationPipe(ipoIdParamSchema)) params: IpoIdParam,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    const payload = await this.ipos.getGmpHistory(params.id);
    return this.respondObjectWithEtag(payload, req, res);
  }

  /**
   * GET /ipos/:id/subscription-history
   *
   * Phase 34.2 — Expose historical category subscription observations in chronological order.
   */
  @Get(':id/subscription-history')
  async getSubscriptionHistory(
    @Param(new ZodValidationPipe(ipoIdParamSchema)) params: IpoIdParam,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    const payload = await this.ipos.getSubscriptionHistory(params.id);
    return this.respondObjectWithEtag(payload, req, res);
  }

  @Get(':id/timeline')
  async getTimeline(
    @Param(new ZodValidationPipe(ipoIdParamSchema)) params: IpoIdParam,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    const payload = await this.ipos.getTimeline(params.id);
    return this.respondObjectWithEtag(payload, req, res);
  }

  @Get(':id/sources')
  async getSources(
    @Param(new ZodValidationPipe(ipoIdParamSchema)) params: IpoIdParam,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    const payload = await this.ipos.getSources(params.id);
    return this.respondObjectWithEtag(payload, req, res);
  }

  /**
   * GET /ipos/:id/changes
   *
   * Phase 23 — IPO Change History & Data Audit API.
   * Read-only endpoint returning deterministic, historical canonical field change events.
   * Supports optional query filtering by exact field name (?field=price_band_low)
   * and/or source code (?source=sebi).
   */
  @Get(':id/changes')
  async getChanges(
    @Param(new ZodValidationPipe(ipoIdParamSchema)) params: IpoIdParam,
    @Query(new ZodValidationPipe(ipoChangesQuerySchema)) query: IpoChangesQuery,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    const payload = await this.ipos.getChanges(params.id, query);
    return this.respondObjectWithEtag(payload, req, res);
  }

  /**
   * GET /ipos/:id/lineage
   *
   * Phase 24 — Field-Level IPO Data Lineage & Provenance.
   * Read-only endpoint exposing field-level provenance/lineage for a canonical IPO.
   * Supports optional query filtering by exact field name (?field=priceBandLow)
   * and/or source code (?source=sebi).
   */
  @Get(':id/lineage')
  getLineage(
    @Param(new ZodValidationPipe(ipoIdParamSchema)) params: IpoIdParam,
    @Query(new ZodValidationPipe(ipoLineageQuerySchema)) query: IpoLineageQuery,
  ) {
    return this.ipos.getLineage(params.id, query);
  }


  @Get(':id/reconciliation')
  getReconciliation(
    @Param(new ZodValidationPipe(ipoIdParamSchema)) params: IpoIdParam,
  ) {
    return this.ipos.getReconciliation(params.id);
  }

  @Get(':id/refresh-plan')
  getRefreshPlan(
    @Param(new ZodValidationPipe(ipoIdParamSchema)) params: IpoIdParam,
  ) {
    return this.ipos.getRefreshPlan(params.id);
  }

  @Post(':id/refresh')
  @HttpCode(200)
  executeRefresh(
    @Param(new ZodValidationPipe(ipoIdParamSchema)) params: IpoIdParam,
    @Body(new ZodValidationPipe(refreshIpoSchema)) body: RefreshIpoDto,
  ) {
    return this.ipos.executeRefresh(params.id, body.source);
  }

  /**
   * POST /ipos/:id/refresh-verification
   *
   * Phase 15 — post-refresh verification (Corrected).
   *
   * POST is used rather than GET because the request body carries
   * execution context from Phase 14 (executionStatus, ISO timestamps)
   * that cannot be safely reconstructed from query parameters in a
   * deterministic way. The endpoint is read-only and performs zero
   * writes — POST here is a "compute" operation, not a mutation.
   *
   * Accepts the Phase 14 execution result context and returns a
   * deterministic, read-only verification report:
   *  - Was the requested IPO actually observed by the requested source?
   *  - Did canonical field values change (backed by IpoChangeEvent)?
   *  - What quality/conflict issues remain?
   *  - Is another refresh still needed?
   *
   * This endpoint does NOT execute a refresh.
   */
  @Post(':id/refresh-verification')
  @HttpCode(200)
  verifyRefresh(
    @Param(new ZodValidationPipe(ipoIdParamSchema)) params: IpoIdParam,
    @Body(new ZodValidationPipe(verifyRefreshSchema)) body: VerifyRefreshDto,
  ) {
    return this.ipos.verifyRefresh(
      params.id,
      body.source,
      body.executionStatus,
      body.refreshStartedAt,
      body.refreshCompletedAt,
    );
  }

  /**
   * POST /ipos/:id/smart-refresh
   *
   * Phase 16 — Smart IPO Refresh Workflow Orchestration.
   * Synchronous, single-request workflow that orchestrates:
   *  1. Phase 13 Refresh Plan generation
   *  2. Phase 14 Controlled Execution (only if RECOMMENDED by plan)
   *  3. Phase 15 Post-Refresh Verification & Reconciliation (if execution COMPLETED)
   *  4. Combined SmartRefreshResult with clear final outcome status.
   */
  @Post(':id/smart-refresh')
  @HttpCode(200)
  smartRefresh(
    @Param(new ZodValidationPipe(ipoIdParamSchema)) params: IpoIdParam,
    @Body(new ZodValidationPipe(smartRefreshIpoSchema)) body: SmartRefreshIpoDto,
  ) {
    return this.ipos.smartRefresh(params.id, body.source);
  }

  /**
   * GET /ipos/:id/coverage
   *
   * Phase 19 — Smart IPO Data Coverage & Source Reconciliation Intelligence.
   * Deterministic, read-only analysis of field-level data completeness, provenances,
   * cross-source reconciliation outcomes, and refresh recommendations.
   */
  @Get(':id/coverage')
  getCoverage(
    @Param(new ZodValidationPipe(ipoIdParamSchema)) params: IpoIdParam,
  ) {
    return this.ipos.getCoverage(params.id);
  }

  /**
   * GET /ipos/:id/quality
   *
   * Phase 20 — IPO Data Completeness & Canonical Quality Gate.
   * Read-only production-quality assessment for an IPO canonical record.
   * Combines Quality Engine, Reconciliation, Freshness, Coverage, and Lifecycle
   * semantics into a single deterministic quality gate report.
   */
  @Get(':id/quality')
  getQuality(
    @Param(new ZodValidationPipe(ipoIdParamSchema)) params: IpoIdParam,
  ) {
    return this.ipos.getQuality(params.id);
  }

  @Get(':id')
  async getById(
    @Param(new ZodValidationPipe(ipoIdParamSchema)) params: IpoIdParam,
    @Req() req?: Request,
    @Res() res?: Response,
  ) {
    const payload = await this.ipos.getById(params.id);
    return this.respondObjectWithEtag(payload, req, res);
  }
}
