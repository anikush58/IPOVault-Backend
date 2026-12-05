import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { IpoController } from './ipo.controller';
import { IpoService } from './ipo.service';
import { IpoRepository } from './ipo.repository';
import { AppException } from '../../common/errors/app.exception';
import { PrismaService } from '../../database/prisma.service';
import { ReconciliationService } from '../discovery/reconciliation.service';
import { DiscoveryRefreshService } from '../discovery/discovery-refresh.service';
import { DiscoveryRefreshExecutionService } from '../discovery/discovery-refresh-execution.service';
import { DiscoveryRefreshVerificationService } from '../discovery/discovery-refresh-verification.service';
import { DiscoverySmartRefreshService } from '../discovery/discovery-smart-refresh.service';
import { DiscoveryCoverageService } from '../discovery/discovery-coverage.service';
import { DiscoveryQualityGateService } from '../discovery/discovery-quality-gate.service';

describe('IpoController API Endpoints', () => {
  let controller: IpoController;
  let service: IpoService;
  let qualityGateService: DiscoveryQualityGateService;
  let reconciliationService: ReconciliationService;

  const mockIpoRecord = {
    id: '11111111-1111-1111-1111-111111111111',
    companyId: 'comp-1',
    company: {
      id: 'comp-1',
      legalName: 'Test Company Ltd',
      displayName: 'Test Company',
      cin: 'L12345MH2020PLC123456',
      website: 'https://example.com',
      industry: 'Technology',
      sector: 'IT',
    },
    marketSegment: 'MAINBOARD' as const,
    exchange: 'NSE' as const,
    status: 'OPEN' as const,
    symbol: 'TEST',
    issueSize: null,
    freshIssueSize: null,
    ofsSize: null,
    faceValue: null,
    priceBandLow: null,
    priceBandHigh: null,
    lotSize: 100,
    minimumLots: 1,
    lifecycleEvents: [],
    createdAt: new Date('2026-09-01T00:00:00.000Z'),
    updatedAt: new Date('2026-09-01T00:00:00.000Z'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IpoController],
      providers: [
        IpoService,
        {
          provide: IpoRepository,
          useValue: {
            findMany: jest.fn().mockResolvedValue([mockIpoRecord]),
            count: jest.fn().mockResolvedValue(1),
            findById: jest.fn().mockImplementation((id: string) => {
              if (id === '11111111-1111-1111-1111-111111111111') {
                return Promise.resolve({
                  ...mockIpoRecord,
                  company: mockIpoRecord.company,
                  lifecycleEvents: [
                    {
                      id: 'evt-1',
                      ipoId: id,
                      eventType: 'OPEN',
                      eventDate: new Date('2026-09-01'),
                      sourceId: 'src-1',
                      sourceReference: 'ref-1',
                      createdAt: new Date(),
                      updatedAt: new Date(),
                    },
                  ],
                });
              }
              return Promise.resolve(null);
            }),
            findTimelineEvents: jest.fn().mockResolvedValue([
              {
                id: 'evt-1',
                ipoId: '11111111-1111-1111-1111-111111111111',
                eventType: 'OPEN',
                eventDate: new Date('2026-09-01'),
                sourceId: 'src-1',
                sourceReference: 'ref-1',
                createdAt: new Date('2026-09-01'),
                updatedAt: new Date('2026-09-01'),
              },
            ]),
            findSources: jest.fn().mockResolvedValue([
              {
                id: 'ident-1',
                ipoId: '11111111-1111-1111-1111-111111111111',
                sourceId: 'src-1',
                externalId: 'EXT-123',
                symbol: 'TEST',
                createdAt: new Date('2026-09-01'),
                updatedAt: new Date('2026-09-01'),
                source: {
                  id: 'src-1',
                  code: 'NSE',
                  name: 'National Stock Exchange',
                  sourceType: 'EXCHANGE',
                },
              },
            ]),
            findChangeEvents: jest.fn().mockImplementation((id: string, query?: { field?: string; source?: string }) => {
              if (id !== '11111111-1111-1111-1111-111111111111') return Promise.resolve([]);
              const events = [
                {
                  id: 'chg-2',
                  ipoId: id,
                  fieldName: 'price_band_high',
                  oldValue: '175.00',
                  newValue: '180.00',
                  changeType: 'PRICE_BAND_CHANGED',
                  sourceId: 'src-1',
                  sourceReference: 'ref-2',
                  detectedAt: new Date('2026-09-10T12:00:00.000Z'),
                  createdAt: new Date('2026-09-10T12:00:00.000Z'),
                  source: {
                    id: 'src-1',
                    code: 'NSE',
                    name: 'National Stock Exchange',
                    sourceType: 'EXCHANGE',
                  },
                },
                {
                  id: 'chg-1',
                  ipoId: id,
                  fieldName: 'lot_size',
                  oldValue: null,
                  newValue: '100',
                  changeType: 'LOT_SIZE_CHANGED',
                  sourceId: 'src-2',
                  sourceReference: 'ref-1',
                  detectedAt: new Date('2026-09-05T10:00:00.000Z'),
                  createdAt: new Date('2026-09-05T10:00:00.000Z'),
                  source: {
                    id: 'src-2',
                    code: 'SEBI',
                    name: 'Securities and Exchange Board of India',
                    sourceType: 'OFFICIAL_FILING',
                  },
                },
              ];
              let res = events;
              if (query?.field) {
                res = res.filter((e) => e.fieldName === query.field);
              }
              if (query?.source) {
                const sCode = query.source.toLowerCase();
                res = res.filter((e) => e.source?.code.toLowerCase() === sCode);
              }
              return Promise.resolve(res);
            }),
            findFieldProvenances: jest.fn().mockImplementation((id: string, _companyId?: string, query?: { field?: string; source?: string }) => {
              if (id !== '11111111-1111-1111-1111-111111111111') return Promise.resolve([]);
              const provs = [
                {
                  id: 'prov-1',
                  entityType: 'IPO',
                  entityId: id,
                  fieldName: 'price_band_high',
                  value: '180.00',
                  sourceId: 'src-1',
                  sourceReference: 'ref-2',
                  retrievedAt: new Date('2026-09-10T12:00:00.000Z'),
                  confidence: new Prisma.Decimal('1.000'),
                  createdAt: new Date('2026-09-10T12:00:00.000Z'),
                  source: {
                    id: 'src-1',
                    code: 'NSE',
                    name: 'National Stock Exchange',
                    sourceType: 'EXCHANGE',
                  },
                },
              ];
              let res = provs;
              if (query?.field) {
                const f = query.field.toLowerCase();
                res = res.filter((p) => p.fieldName.toLowerCase() === f || f === 'pricebandhigh');
              }
              if (query?.source) {
                const sCode = query.source.toLowerCase();
                res = res.filter((p) => p.source?.code.toLowerCase() === sCode);
              }
              return Promise.resolve(res);
            }),
          },
        },
        {
          provide: PrismaService,
          useValue: {},
        },
        {
          provide: ReconciliationService,
          useValue: {
            reconcileIpo: jest.fn().mockResolvedValue({
              ipoId: '11111111-1111-1111-1111-111111111111',
              hasCrossSourceConflict: false,
              canonicalValues: {},
              sebiActiveObservation: {},
              exchangeActiveObservation: {},
              fieldComparisons: [],
              provenanceReport: { ipoId: '11111111-1111-1111-1111-111111111111', hasAnyConflict: false, conflicts: [] },
            }),
          },
        },
        {
          provide: DiscoveryRefreshService,
          useValue: {
            generatePlan: jest.fn().mockResolvedValue({
              ipoId: '11111111-1111-1111-1111-111111111111',
              generatedAt: new Date('2026-09-10T12:00:00.000Z'),
              hasRecommendedActions: false,
              actions: [],
            }),
          },
        },
        {
          provide: DiscoveryRefreshExecutionService,
          useValue: {
            execute: jest.fn().mockResolvedValue({
              ipoId: '11111111-1111-1111-1111-111111111111',
              sourceCode: 'sebi',
              status: 'SKIPPED',
              startedAt: new Date('2026-09-10T12:00:00.000Z'),
              completedAt: new Date('2026-09-10T12:00:00.000Z'),
              outcome: 'SKIPPED',
              message: 'Refresh action skipped',
              reasons: ['NO_REFRESH_REQUIRED'],
            }),
          },
        },
        {
          provide: DiscoveryRefreshVerificationService,
          useValue: {
            verify: jest.fn().mockResolvedValue({
              ipoId: '11111111-1111-1111-1111-111111111111',
              sourceCode: 'sebi',
              executionStatus: 'COMPLETED',
              refreshStartedAt: new Date('2026-09-10T11:59:00.000Z'),
              refreshCompletedAt: new Date('2026-09-10T12:00:00.000Z'),
              snapshotBefore: { bySource: {}, capturedAt: new Date('2026-09-10T11:59:00.000Z') },
              snapshotAfter: { bySource: {}, capturedAt: new Date('2026-09-10T12:00:00.000Z') },
              newProvenanceRecorded: false,
              fieldChanges: [],
              changedFieldCount: 0,
              qualitySummary: { status: 'HEALTHY', findings: [], summary: { errors: 0, warnings: 0, info: 0 } },
              freshnessSummary: { ipoId: '11111111-1111-1111-1111-111111111111', overallStatus: 'UNKNOWN', highestPriority: 'NONE', sourceDecisions: [], evaluatedAt: new Date() },
              reconciliationSummary: { ipoId: '11111111-1111-1111-1111-111111111111', hasCrossSourceConflict: false, canonicalValues: {}, sebiActiveObservation: {}, exchangeActiveObservation: {}, fieldComparisons: [], provenanceReport: { ipoId: '11111111-1111-1111-1111-111111111111', hasAnyConflict: false, conflicts: [] } },
              postRefreshPlan: { ipoId: '11111111-1111-1111-1111-111111111111', overallStatus: 'UNKNOWN', highestPriority: 'NONE', hasRecommendedActions: false, generatedAt: new Date(), actions: [] },
              verdict: { adequacy: 'REFRESH_DID_NOT_HELP', reasons: ['NO_NEW_PROVENANCE_RECORDED'], furtherRefreshRecommended: false },
              verifiedAt: new Date('2026-09-10T12:00:01.000Z'),
            }),
          },
        },
        {
          provide: DiscoverySmartRefreshService,
          useValue: {
            smartRefresh: jest.fn().mockResolvedValue({
              ipoId: '11111111-1111-1111-1111-111111111111',
              sourceCode: 'sebi',
              generatedAt: new Date('2026-09-10T12:00:00.000Z'),
              finalOutcome: 'REFRESHED_AND_VERIFIED',
              summaryMessage: "Successfully refreshed 'sebi'.",
              initialRefreshPlan: { ipoId: '11111111-1111-1111-1111-111111111111', overallStatus: 'STALE', actions: [] },
            }),
          },
        },
        {
          provide: DiscoveryCoverageService,
          useValue: {
            evaluateCoverage: jest.fn().mockResolvedValue({
              ipoId: '11111111-1111-1111-1111-111111111111',
              overallStatus: 'COVERED',
              summary: { totalFields: 15, covered: 15, missing: 0, stale: 0, conflict: 0, notExpected: 0, unknown: 0 },
              fields: [],
              refreshRecommendations: [],
              evaluatedAt: new Date('2026-09-10T12:00:00.000Z'),
            }),
          },
        },
        {
          provide: DiscoveryQualityGateService,
          useValue: {
            evaluateQualityGate: jest.fn().mockResolvedValue({
              ipoId: '11111111-1111-1111-1111-111111111111',
              status: 'PASS',
              summary: { totalChecks: 15, passed: 15, warnings: 0, blockers: 0 },
              blockers: [],
              warnings: [],
              fields: [],
              qualityFindings: [],
              coverageSummary: { totalFields: 15, covered: 15, missing: 0, stale: 0, conflict: 0, notExpected: 0, unknown: 0 },
              refreshRecommendations: [],
              evaluatedAt: new Date('2026-09-10T12:00:00.000Z'),
            }),
          },
        },
      ],
    }).compile();

    controller = module.get<IpoController>(IpoController);
    service = module.get<IpoService>(IpoService);
    qualityGateService = module.get<DiscoveryQualityGateService>(DiscoveryQualityGateService);
    reconciliationService = module.get<ReconciliationService>(ReconciliationService);
  });

  it('1. GET /ipos - returns paginated list of IPOs', async () => {
    const result = await controller.list({ page: 1, limit: 10 });
    expect(result.data).toHaveLength(1);
    expect(result.meta).toEqual({ page: 1, limit: 10, total: 1, totalPages: 1 });
  });

  it('2. GET /ipos/upcoming - filters by status UPCOMING', async () => {
    const listSpy = jest.spyOn(service, 'list');
    await controller.upcoming({ page: 1, limit: 10 });
    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'UPCOMING' }),
    );
  });

  it('3. GET /ipos/open - filters by status OPEN', async () => {
    const listSpy = jest.spyOn(service, 'list');
    await controller.open({ page: 1, limit: 10 });
    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'OPEN' }),
    );
  });

  it('4. GET /ipos/closed - filters by status CLOSED', async () => {
    const listSpy = jest.spyOn(service, 'list');
    await controller.closed({ page: 1, limit: 10 });
    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'CLOSED' }),
    );
  });

  it('4b. GET /ipos/allotment-out - filters by status ALLOTMENT_COMPLETED', async () => {
    const listSpy = jest.spyOn(service, 'list');
    await controller.allotmentOut({ page: 1, limit: 10 });
    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'ALLOTMENT_COMPLETED' }),
    );
  });

  it('4c. GET /ipos/listed - filters by status LISTED', async () => {
    const listSpy = jest.spyOn(service, 'list');
    await controller.listed({ page: 1, limit: 10 });
    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'LISTED' }),
    );
  });

  it('5. GET /ipos/listing-soon - filters by status LISTING_PENDING', async () => {
    const listSpy = jest.spyOn(service, 'list');
    await controller.listingSoon({ page: 1, limit: 10 });
    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'LISTING_PENDING' }),
    );
  });

  it('filters by multiple comma-separated statuses in list query', async () => {
    const listSpy = jest.spyOn(service, 'list');
    await controller.list({ page: 1, limit: 10, status: ['UPCOMING', 'OPEN'] as any });
    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: ['UPCOMING', 'OPEN'] }),
    );
  });

  it('6. GET /ipos/:id/timeline - returns lifecycle timeline events', async () => {
    const result = await controller.getTimeline({
      id: '11111111-1111-1111-1111-111111111111',
    });
    expect(result.ipoId).toBe('11111111-1111-1111-1111-111111111111');
    expect(result.events).toHaveLength(1);
    expect(result.events[0].eventType).toBe('OPEN');
    expect(result.events[0].eventDate).toBe('2026-09-01');
  });

  it('7. GET /ipos/:id/sources - returns mapped source identities without secrets', async () => {
    const result = await controller.getSources({
      id: '11111111-1111-1111-1111-111111111111',
    });
    expect(result.ipoId).toBe('11111111-1111-1111-1111-111111111111');
    expect(result.sources).toHaveLength(1);
    expect(result.sources[0].sourceCode).toBe('NSE');
    expect(result.sources[0].externalId).toBe('EXT-123');
  });

  it('8. GET /ipos/:id/reconciliation - returns reconciliation analysis summary', async () => {
    const result = await controller.getReconciliation({
      id: '11111111-1111-1111-1111-111111111111',
    });
    expect(result.ipoId).toBe('11111111-1111-1111-1111-111111111111');
    expect(result.hasCrossSourceConflict).toBe(false);
  });

  it('9. GET /ipos/:id - 404 behavior for unknown IPO ID', async () => {
    await expect(
      controller.getById({ id: '99999999-9999-9999-9999-999999999999' }),
    ).rejects.toThrow(AppException);
  });

  it('10. GET /ipos/:id/refresh-plan - returns refresh plan', async () => {
    const result = await controller.getRefreshPlan({
      id: '11111111-1111-1111-1111-111111111111',
    });
    expect(result.ipoId).toBe('11111111-1111-1111-1111-111111111111');
    expect(result.hasRecommendedActions).toBe(false);
    expect(result.actions).toEqual([]);
  });

  it('11. POST /ipos/:id/refresh - executes controlled refresh for given source', async () => {
    const result = await controller.executeRefresh(
      { id: '11111111-1111-1111-1111-111111111111' },
      { source: 'sebi' },
    );
    expect(result.ipoId).toBe('11111111-1111-1111-1111-111111111111');
    expect(result.sourceCode).toBe('sebi');
    expect(result.status).toBe('SKIPPED');
  });

  it('12. POST /ipos/:id/refresh-verification - returns post-refresh verification report', async () => {
    const now = new Date('2026-09-10T12:00:00.000Z');
    const result = await controller.verifyRefresh(
      { id: '11111111-1111-1111-1111-111111111111' },
      {
        source: 'sebi',
        executionStatus: 'COMPLETED',
        refreshStartedAt: new Date('2026-09-10T11:59:00.000Z'),
        refreshCompletedAt: now,
      },
    );
    expect(result.ipoId).toBe('11111111-1111-1111-1111-111111111111');
    expect(result.sourceCode).toBe('sebi');
    expect(result.executionStatus).toBe('COMPLETED');
    expect(result.verdict).toBeDefined();
    expect(result.verdict.adequacy).toBe('REFRESH_DID_NOT_HELP');
    expect(result.postRefreshPlan).toBeDefined();
    expect(result.qualitySummary).toBeDefined();
  });

  it('13. POST /ipos/:id/smart-refresh - executes full smart refresh workflow', async () => {
    const result = await controller.smartRefresh(
      { id: '11111111-1111-1111-1111-111111111111' },
      { source: 'sebi' },
    );
    expect(result.ipoId).toBe('11111111-1111-1111-1111-111111111111');
    expect(result.sourceCode).toBe('sebi');
    expect(result.finalOutcome).toBe('REFRESHED_AND_VERIFIED');
    expect(result.summaryMessage).toBeDefined();
  });

  it('14. GET /ipos/:id/coverage - returns data coverage analysis report', async () => {
    const result = await controller.getCoverage({
      id: '11111111-1111-1111-1111-111111111111',
    });
    expect(result.ipoId).toBe('11111111-1111-1111-1111-111111111111');
    expect(result.overallStatus).toBe('COVERED');
    expect(result.summary).toBeDefined();
    expect(result.fields).toBeDefined();
  });

  it('15. GET /ipos/:id/quality - returns canonical quality gate report', async () => {
    const result = await controller.getQuality({
      id: '11111111-1111-1111-1111-111111111111',
    });
    expect(result.ipoId).toBe('11111111-1111-1111-1111-111111111111');
    expect(result.status).toBe('PASS');
    expect(result.summary).toBeDefined();
    expect(result.blockers).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it('16. GET /ipos/:id - returns IPO detail with dataReadiness summary attached', async () => {
    const result = await controller.getById({
      id: '11111111-1111-1111-1111-111111111111',
    });
    expect(result.id).toBe('11111111-1111-1111-1111-111111111111');
    expect(result.dataReadiness).toBeDefined();
    expect(result.dataReadiness?.status).toBe('READY');
    expect(result.dataReadiness?.isReady).toBe(true);
  });

  it('17. Quality Gate failure in getById does not corrupt canonical data or throw 500', async () => {
    jest.spyOn(qualityGateService, 'evaluateQualityGate').mockRejectedValueOnce(new Error('DB failure'));

    const result = await controller.getById({
      id: '11111111-1111-1111-1111-111111111111',
    });
    expect(result.id).toBe('11111111-1111-1111-1111-111111111111');
    expect(result.dataReadiness).toBeUndefined();
  });

  it('18. GET /ipos list endpoint items do NOT contain dataReadiness (no N+1 evaluation)', async () => {
    const result = await controller.list({ page: 1, limit: 10 });
    expect(result.data[0].id).toBe('11111111-1111-1111-1111-111111111111');
    expect(result.data[0].dataReadiness).toBeUndefined();
  });

  it('19. GET /ipos/:id/changes - returns persisted change events ordered by detectedAt desc with mapped source metadata', async () => {
    const result = await controller.getChanges(
      { id: '11111111-1111-1111-1111-111111111111' },
      {},
    );
    expect(result.ipoId).toBe('11111111-1111-1111-1111-111111111111');
    expect(result.changes).toHaveLength(2);

    expect(result.changes[0].id).toBe('chg-2');
    expect(result.changes[0].fieldName).toBe('price_band_high');
    expect(result.changes[0].oldValue).toBe('175.00');
    expect(result.changes[0].newValue).toBe('180.00');
    expect(result.changes[0].source?.code).toBe('NSE');

    expect(result.changes[1].id).toBe('chg-1');
    expect(result.changes[1].oldValue).toBeNull();
    expect(result.changes[1].source?.code).toBe('SEBI');
  });

  it('20. GET /ipos/:id/changes - supports field name and source code filtering', async () => {
    const fieldFiltered = await controller.getChanges(
      { id: '11111111-1111-1111-1111-111111111111' },
      { field: 'lot_size' },
    );
    expect(fieldFiltered.changes).toHaveLength(1);
    expect(fieldFiltered.changes[0].fieldName).toBe('lot_size');

    const sourceFiltered = await controller.getChanges(
      { id: '11111111-1111-1111-1111-111111111111' },
      { source: 'sebi' },
    );
    expect(sourceFiltered.changes).toHaveLength(1);
    expect(sourceFiltered.changes[0].source?.code).toBe('SEBI');
  });

  it('21. GET /ipos/:id/changes - 404 behavior for unknown IPO ID', async () => {
    await expect(
      controller.getChanges(
        { id: '99999999-9999-9999-9999-999999999999' },
        {},
      ),
    ).rejects.toThrow(AppException);
  });

  it('22. GET /ipos/:id/changes - does not invoke Quality Gate, Coverage, or Reconciliation', async () => {
    const qgSpy = jest.spyOn(qualityGateService, 'evaluateQualityGate');
    const recSpy = jest.spyOn(reconciliationService, 'reconcileIpo');

    await controller.getChanges(
      { id: '11111111-1111-1111-1111-111111111111' },
      {},
    );

    expect(qgSpy).not.toHaveBeenCalled();
    expect(recSpy).not.toHaveBeenCalled();
  });

  it('23. GET /ipos/:id/lineage - returns field-level lineage DTO with source metadata', async () => {
    const result = await controller.getLineage(
      { id: '11111111-1111-1111-1111-111111111111' },
      {},
    );
    expect(result.ipoId).toBe('11111111-1111-1111-1111-111111111111');
    expect(result.fields).toHaveLength(1);
    expect(result.fields[0].fieldName).toBe('priceBandHigh');
    expect(result.fields[0].observedValue).toBe('180.00');
    expect(result.fields[0].source?.code).toBe('NSE');
  });

  it('24. GET /ipos/:id/lineage - 404 behavior for unknown IPO ID', async () => {
    await expect(
      controller.getLineage(
        { id: '99999999-9999-9999-9999-999999999999' },
        {},
      ),
    ).rejects.toThrow(AppException);
  });

  it('25. GET /ipos/:id/lineage - does not invoke Quality Gate, Coverage, or Reconciliation', async () => {
    const qgSpy = jest.spyOn(qualityGateService, 'evaluateQualityGate');
    const recSpy = jest.spyOn(reconciliationService, 'reconcileIpo');

    await controller.getLineage(
      { id: '11111111-1111-1111-1111-111111111111' },
      {},
    );

    expect(qgSpy).not.toHaveBeenCalled();
    expect(recSpy).not.toHaveBeenCalled();
  });

  it('26. GET /ipos - emits deterministic ETag on 200 and returns 304 Not Modified on matching If-None-Match', async () => {
    const setHeaders: Record<string, string> = {};
    let statusCode = 0;
    let jsonPayload: any = null;
    const endMock = jest.fn();
    const resMock: any = {
      setHeader: (k: string, v: string) => {
        setHeaders[k] = v;
      },
      status: (code: number) => {
        statusCode = code;
        return resMock;
      },
      json: (body: any) => {
        jsonPayload = body;
        return resMock;
      },
      end: endMock,
    };

    await controller.list({ page: 1, limit: 10 }, { headers: {} } as any, resMock);

    expect(statusCode).toBe(200);
    expect(setHeaders['ETag']).toMatch(/^"[a-f0-9]{64}"$/);
    expect(setHeaders['Cache-Control']).toBe('no-cache');
    expect(jsonPayload?.data).toHaveLength(1);

    const firstEtag = setHeaders['ETag'];
    jsonPayload = null;
    statusCode = 0;

    await controller.list(
      { page: 1, limit: 10 },
      { headers: { 'if-none-match': firstEtag } } as any,
      resMock,
    );

    expect(statusCode).toBe(304);
    expect(setHeaders['ETag']).toBe(firstEtag);
    expect(setHeaders['Cache-Control']).toBe('no-cache');
    expect(endMock).toHaveBeenCalledTimes(1);
    expect(jsonPayload).toBeNull();
  });

  it('27. GET /ipos/:id emits ETag & 304 Not Modified and GET /ipos/sync-version reflects bumped catalog state', async () => {
    const { IpoSyncVersionService } = await import('./ipo-sync-version.service');
    const syncVersion = new IpoSyncVersionService();
    const ctrlWithSync = new IpoController(service, syncVersion);

    const headers: Record<string, string> = {};
    let statusCode = 0;
    let bodyPayload: any = null;
    const endMock = jest.fn();
    const resMock: any = {
      setHeader: (k: string, v: string) => {
        headers[k] = v;
      },
      status: (code: number) => {
        statusCode = code;
        return resMock;
      },
      json: (body: any) => {
        bodyPayload = body;
        return resMock;
      },
      end: endMock,
    };

    await ctrlWithSync.getById(
      { id: '11111111-1111-1111-1111-111111111111' },
      { headers: {} } as any,
      resMock,
    );
    expect(statusCode).toBe(200);
    expect(headers['ETag']).toMatch(/^"[a-f0-9]{64}"$/);
    expect(headers['Cache-Control']).toBe('no-cache');
    expect(bodyPayload?.data?.id).toBe('11111111-1111-1111-1111-111111111111');

    const etag1 = headers['ETag'];
    statusCode = 0;
    bodyPayload = null;
    await ctrlWithSync.getById(
      { id: '11111111-1111-1111-1111-111111111111' },
      { headers: { 'if-none-match': etag1 } } as any,
      resMock,
    );
    expect(statusCode).toBe(304);
    expect(endMock).toHaveBeenCalledTimes(1);

    const v1 = await ctrlWithSync.getSyncVersion();
    const events: any[] = [];
    const unsub = syncVersion.subscribe((evt) => events.push(evt));
    syncVersion.bumpVersion({
      ipoId: '11111111-1111-1111-1111-111111111111',
      status: 'CLOSED',
      reason: 'admin:update-ipo',
    });
    unsub();

    const v2 = await ctrlWithSync.getSyncVersion();
    expect(v2.version).toBeGreaterThan(v1.version);
    expect(v2.reason).toBe('admin:update-ipo');
    expect(events).toHaveLength(1);
    expect(events[0].status).toBe('CLOSED');
    syncVersion.onModuleDestroy();
  });
});
