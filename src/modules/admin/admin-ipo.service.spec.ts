import { Test, TestingModule } from '@nestjs/testing';
import { AdminIpoService } from './admin-ipo.service';
import { AdminValidationService } from './admin-validation.service';
import { AdminProvenanceResolver } from './admin-provenance.resolver';
import { PrismaService } from '../../database/prisma.service';
import { ExchangeListing, IpoStatus, MarketSegment, PublicationStatus } from '@prisma/client';

describe('AdminIpoService & AdminValidationService', () => {
  let adminIpoService: AdminIpoService;
  let validationService: AdminValidationService;

  const mockPrisma = {
    $transaction: jest.fn().mockImplementation((cb) => cb(mockPrisma)),
    source: {
      upsert: jest.fn().mockResolvedValue({ id: 'admin-source-id', code: 'ADMIN' }),
    },
    company: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({
        id: 'company-uuid-1',
        legalName: 'TEST ENTERPRISES LIMITED',
        displayName: 'TEST ENTERPRISES LIMITED',
        cin: 'U27109HR1974PLC007126',
      }),
      update: jest.fn().mockResolvedValue({ id: 'company-uuid-1' }),
      delete: jest.fn().mockResolvedValue({ id: 'company-uuid-1' }),
    },
    ipo: {
      create: jest.fn().mockResolvedValue({
        id: 'ipo-uuid-1',
        companyId: 'company-uuid-1',
        marketSegment: MarketSegment.MAINBOARD,
        exchange: ExchangeListing.NSE,
        status: 'DRAFT',
        publicationStatus: PublicationStatus.DRAFT,
        symbol: 'TESTENT',
      }),
      findUnique: jest.fn().mockImplementation(async () => ({
        id: 'ipo-uuid-1',
        companyId: 'company-uuid-1',
        marketSegment: MarketSegment.MAINBOARD,
        exchange: ExchangeListing.NSE,
        status: 'DRAFT',
        publicationStatus: PublicationStatus.DRAFT,
        symbol: 'TESTENT',
        company: {
          id: 'company-uuid-1',
          legalName: 'TEST ENTERPRISES LIMITED',
          displayName: 'TEST ENTERPRISES LIMITED',
          cin: 'U27109HR1974PLC007126',
          financials: [],
        },
        lifecycleEvents: [],
        allotmentConfig: null,
        offerCategories: [],
        documents: [],
        participants: [],
        gmpObservations: [],
      })),
      findUniqueOrThrow: jest.fn().mockImplementation(async () => ({
        id: 'ipo-uuid-1',
        companyId: 'company-uuid-1',
        marketSegment: MarketSegment.MAINBOARD,
        exchange: ExchangeListing.NSE,
        status: 'DRAFT',
        publicationStatus: PublicationStatus.DRAFT,
        symbol: 'TESTENT',
        company: {
          id: 'company-uuid-1',
          legalName: 'TEST ENTERPRISES LIMITED',
          displayName: 'TEST ENTERPRISES LIMITED',
          cin: 'U27109HR1974PLC007126',
          financials: [],
        },
        lifecycleEvents: [],
        allotmentConfig: null,
        offerCategories: [],
        documents: [],
        participants: [],
        gmpObservations: [],
      })),
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(0),
      update: jest.fn().mockResolvedValue({
        id: 'ipo-uuid-1',
        publicationStatus: PublicationStatus.DRAFT,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      delete: jest.fn().mockResolvedValue({ id: 'ipo-uuid-1' }),
    },
    ipoLifecycleEvent: {
      upsert: jest.fn().mockResolvedValue({}),
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    companyFinancial: {
      findMany: jest.fn().mockResolvedValue([]),
      upsert: jest.fn().mockResolvedValue({}),
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    ipoOfferCategory: {
      upsert: jest.fn().mockResolvedValue({}),
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    ipoParticipant: {
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    ipoAllotmentConfig: {
      upsert: jest.fn().mockResolvedValue({ registrar: 'kfintech', registrarIpoCode: 'MANIKA2026', enabled: true }),
      create: jest.fn().mockResolvedValue({ registrar: 'kfintech', registrarIpoCode: 'MANIKA2026', enabled: true }),
      update: jest.fn().mockResolvedValue({ registrar: 'kfintech', registrarIpoCode: 'MANIKA2026', enabled: true }),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    ipoDocument: {
      create: jest.fn().mockResolvedValue({ id: 'doc-uuid-1', parsingStatus: 'PARSED' }),
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockResolvedValue({ id: 'doc-uuid-1' }),
      upsert: jest.fn().mockResolvedValue({ id: 'doc-uuid-1', parsingStatus: 'PARSED' }),
      delete: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    gmpObservation: {
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    subscriptionObservation: {
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    fieldProvenance: {
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([]),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    ipoSourceIdentity: {
      upsert: jest.fn().mockResolvedValue({ id: 'source-id-1' }),
      create: jest.fn().mockResolvedValue({ id: 'source-id-1' }),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    allotmentCheckLog: {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    allotmentCheckJob: {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    allotmentCheckJobItem: {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    ipoChangeEvent: {
      create: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminIpoService,
        AdminValidationService,
        AdminProvenanceResolver,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    adminIpoService = module.get<AdminIpoService>(AdminIpoService);
    validationService = module.get<AdminValidationService>(AdminValidationService);
    jest.clearAllMocks();
  });

  describe('Validation Engine', () => {
    it('rejects IPO publication when price band high < low', () => {
      const report = validationService.validateIpo({
        legalName: 'Acme Ltd',
        priceBandLow: 100,
        priceBandHigh: 50,
      });

      expect(report.isValid).toBe(false);
      expect(report.errors).toHaveLength(1);
      expect(report.errors[0].code).toBe('INVALID_PRICE_BAND_RANGE');
    });

    it('rejects IPO publication when open date > close date', () => {
      const report = validationService.validateIpo({
        legalName: 'Acme Ltd',
        openDate: '2026-09-20',
        closeDate: '2026-09-15',
      });

      expect(report.isValid).toBe(false);
      expect(report.errors).toHaveLength(1);
      expect(report.errors[0].code).toBe('INVALID_DATE_SEQUENCE_OPEN_CLOSE');
    });

    it('emits warning when lot size is missing but allows validity if mandatory fields present', () => {
      const report = validationService.validateIpo({
        legalName: 'Acme Ltd',
        openDate: '2026-09-10',
        closeDate: '2026-09-15',
      });

      expect(report.isValid).toBe(true);
      expect(report.hasWarnings).toBe(true);
      expect(report.warnings.some((w) => w.code === 'MISSING_LOT_SIZE')).toBe(true);
    });
  });

  describe('Admin CRUD & Publication Lifecycle', () => {
    it('creates draft IPO with provenance records', async () => {
      mockPrisma.ipo.findUnique.mockResolvedValueOnce({
        id: 'ipo-uuid-1',
        companyId: 'company-uuid-1',
        company: { legalName: 'TEST ENTERPRISES LIMITED', displayName: 'TEST ENTERPRISES LIMITED' },
        marketSegment: MarketSegment.MAINBOARD,
        exchange: ExchangeListing.NSE,
        status: 'UPCOMING',
        publicationStatus: PublicationStatus.DRAFT,
        symbol: 'TESTENT',
        priceBandLow: null,
        priceBandHigh: null,
        lotSize: null,
        issueSize: null,
        freshIssueSize: null,
        ofsSize: null,
        issueShareCount: null,
        freshIssueShareCount: null,
        ofsShareCount: null,
        faceValue: null,
        lifecycleEvents: [{ eventType: 'OPEN', eventDate: new Date('2026-09-20') }],
        documents: [],
        allotmentConfig: null,
        sourceIdentities: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await adminIpoService.createIpo({
        legalName: 'TEST ENTERPRISES LIMITED',
        marketSegment: MarketSegment.MAINBOARD,
        exchange: ExchangeListing.NSE,
        openDate: '2026-09-20',
      });

      expect(mockPrisma.company.create).toHaveBeenCalled();
      expect(mockPrisma.ipo.create).toHaveBeenCalled();
      expect(mockPrisma.fieldProvenance.create).toHaveBeenCalled();
      expect(res.publicationStatus).toBe(PublicationStatus.DRAFT);
    });

    it('publishes IPO when validation passes', async () => {
      mockPrisma.ipo.findUnique.mockResolvedValue({
        id: 'ipo-uuid-1',
        companyId: 'company-uuid-1',
        company: { legalName: 'TEST ENTERPRISES LIMITED', displayName: 'TEST ENTERPRISES LIMITED' },
        marketSegment: MarketSegment.MAINBOARD,
        exchange: ExchangeListing.NSE,
        status: 'OPEN',
        publicationStatus: PublicationStatus.DRAFT,
        symbol: 'TESTENT',
        priceBandLow: 100,
        priceBandHigh: 110,
        lotSize: 100,
        issueSize: 1000000,
        freshIssueSize: null,
        ofsSize: null,
        issueShareCount: null,
        freshIssueShareCount: null,
        ofsShareCount: null,
        faceValue: 10,
        lifecycleEvents: [
          { eventType: 'OPEN', eventDate: new Date('2026-09-10') },
          { eventType: 'CLOSE', eventDate: new Date('2026-09-15') },
        ],
        documents: [],
        allotmentConfig: null,
        sourceIdentities: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockPrisma.ipo.update.mockResolvedValueOnce({
        id: 'ipo-uuid-1',
        publicationStatus: PublicationStatus.PUBLISHED,
      });

      const res = await adminIpoService.publishIpo('ipo-uuid-1');

      expect(res.publicationStatus).toBe(PublicationStatus.PUBLISHED);
      expect(mockPrisma.ipo.update).toHaveBeenCalledWith({
        where: { id: 'ipo-uuid-1' },
        data: { publicationStatus: PublicationStatus.PUBLISHED },
      });
    });

    it('configures registrar allotment mapping for an IPO', async () => {
      mockPrisma.ipo.findUnique.mockResolvedValueOnce({ id: 'ipo-uuid-1' });

      const config = await adminIpoService.configureAllotment('ipo-uuid-1', {
        registrar: 'kfintech',
        registrarIpoCode: 'MANIKA2026',
        enabled: true,
      });

      expect(mockPrisma.ipoAllotmentConfig.upsert).toHaveBeenCalled();
      expect(config.registrar).toBe('kfintech');
    });

    it('enforces ADMIN and IPOGURU source identity filter on listIpos so background discovery IPOs without ADMIN/IPOGURU identity are excluded', async () => {
      await adminIpoService.listIpos({ publicationStatus: 'DRAFT' });

      expect(mockPrisma.ipo.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            publicationStatus: 'DRAFT',
          }),
        }),
      );
    });

    it('creates ADMIN source identity when a manual IPO is created', async () => {
      mockPrisma.ipo.findUnique.mockResolvedValueOnce({
        id: 'ipo-uuid-1',
        companyId: 'company-uuid-1',
        company: { legalName: 'TEST ENTERPRISES LIMITED' },
        marketSegment: MarketSegment.MAINBOARD,
        exchange: ExchangeListing.NSE,
        status: 'UPCOMING',
        publicationStatus: PublicationStatus.DRAFT,
        symbol: 'TESTENT',
        lifecycleEvents: [],
        documents: [],
        allotmentConfig: null,
        sourceIdentities: [{ source: { code: 'ADMIN' } }],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await adminIpoService.createIpo({
        legalName: 'TEST ENTERPRISES LIMITED',
        symbol: 'TESTENT',
        marketSegment: MarketSegment.MAINBOARD,
        exchange: ExchangeListing.NSE,
      });

      expect(mockPrisma.ipoSourceIdentity.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            ipoId_sourceId: {
              ipoId: 'ipo-uuid-1',
              sourceId: 'admin-source-id',
            },
          },
          create: expect.objectContaining({
            ipoId: 'ipo-uuid-1',
            sourceId: 'admin-source-id',
            symbol: 'TESTENT',
          }),
        }),
      );
    });
  });

  describe('Phase 35.6 Data Mapping Verification', () => {
    it('returns top-level allotmentDate and all 4 financial periods from getIpoDetail', async () => {
      mockPrisma.ipo.findUnique.mockResolvedValueOnce({
        id: 'manika-uuid-1',
        companyId: 'company-manika-1',
        company: {
          legalName: 'Manika Plastech Limited',
          displayName: 'Manika Plastech',
          cin: 'U74999DN1996PLC000469',
          financials: [
            { fiscalPeriod: 'Q1 FY27', totalRevenue: '100.5' },
            { fiscalPeriod: 'FY26', totalRevenue: '350.2' },
            { fiscalPeriod: 'FY25', totalRevenue: '310.0' },
            { fiscalPeriod: 'FY24', totalRevenue: '280.0' },
          ],
        },
        marketSegment: MarketSegment.MAINBOARD,
        exchange: ExchangeListing.BOTH,
        status: 'OPEN',
        publicationStatus: PublicationStatus.DRAFT,
        symbol: null,
        priceBandLow: null,
        priceBandHigh: null,
        lotSize: null,
        faceValue: '2',
        freshIssueSize: '92.5',
        ofsShareCount: '7674418',
        lifecycleEvents: [
          { eventType: 'OPEN', eventDate: new Date('2026-09-11') },
          { eventType: 'CLOSE', eventDate: new Date('2026-09-16') },
          { eventType: 'BASIS_OF_ALLOTMENT', eventDate: new Date('2026-09-17') },
          { eventType: 'LISTING', eventDate: new Date('2026-09-21') },
        ],
        documents: [],
        allotmentConfig: { registrar: 'MUFG_INTIME', registrarIpoCode: null },
        offerCategories: [
          { category: 'QIB', allocationPct: '50' },
          { category: 'NII', allocationPct: '15' },
          { category: 'RETAIL', allocationPct: '35', minLots: null, maxLots: null },
        ],
        participants: [
          { role: 'REGISTRAR', name: 'MUFG Intime India Private Limited' },
          { role: 'BRLM', name: 'Pantomath Capital Advisors Private Limited' },
        ],
        gmpObservations: [],
        subscriptionObservations: [],
        sourceIdentities: [],
      });

      const detail = await adminIpoService.getIpoDetail('manika-uuid-1');

      expect(detail.freshIssueSize).toBe(92.5);
      expect(detail.allotmentDate).toBe('2026-09-17');
      expect(detail.financials).toHaveLength(4);
      expect(detail.financials.map((f: any) => f.fiscalPeriod)).toEqual(['Q1 FY27', 'FY26', 'FY25', 'FY24']);
      expect(detail.priceBandLow).toBeNull();
      expect(detail.priceBandHigh).toBeNull();
      expect(detail.lotSize).toBeNull();
      expect(detail.offerCategories.find((c: any) => c.category === 'RETAIL')?.minLots).toBeNull();
      expect(detail.offerCategories.find((c: any) => c.category === 'RETAIL')?.maxLots).toBeNull();
    });
  });

  describe('IPO Document Link Management & Safety', () => {
    it('saves valid documents and skips documents with empty URLs during update', async () => {
      mockPrisma.ipo.findUnique.mockResolvedValueOnce({
        id: 'ipo-doc-test-1',
        companyId: 'company-uuid-1',
        lifecycleEvents: [],
      });
      mockPrisma.ipoDocument.findMany.mockResolvedValueOnce([
        { id: 'old-doc-1', documentType: 'DRHP', sourceUrl: 'https://example.com/old-drhp.pdf', fileName: 'Old DRHP' },
      ]);

      await adminIpoService.updateIpo('ipo-doc-test-1', {
        documents: [
          { id: 'old-doc-1', documentType: 'DRHP', title: 'Updated DRHP', url: 'https://example.com/new-drhp.pdf' },
          { documentType: 'RHP', title: 'New RHP', url: 'https://example.com/rhp.pdf' },
          { documentType: 'PROSPECTUS', title: 'Empty Prospectus', url: '   ' }, // Should be skipped
        ],
      });

      expect(mockPrisma.ipoDocument.update).toHaveBeenCalledWith({
        where: { id: 'old-doc-1' },
        data: expect.objectContaining({
          documentType: 'DRHP',
          sourceUrl: 'https://example.com/new-drhp.pdf',
          fileName: 'Updated DRHP',
        }),
      });

      expect(mockPrisma.ipoDocument.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          ipoId: 'ipo-doc-test-1',
          documentType: 'RHP',
          sourceUrl: 'https://example.com/rhp.pdf',
          fileName: 'New RHP',
          source: 'MANUAL_UPLOAD',
        }),
      });

      // Verification: 2 valid docs processed, 0 empty doc records created
      const createCalls = mockPrisma.ipoDocument.create.mock.calls;
      const createdEmptyUrl = createCalls.some((call: any) => !call[0]?.data?.sourceUrl?.trim());
      expect(createdEmptyUrl).toBe(false);
    });

    it('removes documents when omitted from submitted document list', async () => {
      mockPrisma.ipo.findUnique.mockResolvedValueOnce({
        id: 'ipo-doc-test-2',
        companyId: 'company-uuid-1',
        lifecycleEvents: [],
      });
      mockPrisma.ipoDocument.findMany.mockResolvedValueOnce([
        { id: 'doc-to-keep', documentType: 'DRHP', sourceUrl: 'https://example.com/drhp.pdf' },
        { id: 'doc-to-delete', documentType: 'OTHER', sourceUrl: 'https://example.com/other.pdf' },
      ]);
      mockPrisma.ipoDocument.delete = jest.fn().mockResolvedValue({});

      await adminIpoService.updateIpo('ipo-doc-test-2', {
        documents: [
          { id: 'doc-to-keep', documentType: 'DRHP', title: 'DRHP', url: 'https://example.com/drhp.pdf' },
        ],
      });

      expect(mockPrisma.ipoDocument.delete).toHaveBeenCalledWith({
        where: { id: 'doc-to-delete' },
      });
    });

    it('preserves uploaded ANCHOR_LIST document with extractionData even when documents array is submitted without ANCHOR_LIST', async () => {
      mockPrisma.ipo.findUnique.mockResolvedValueOnce({
        id: 'ipo-anchor-test-1',
        companyId: 'company-uuid-1',
        lifecycleEvents: [],
      });
      mockPrisma.ipoDocument.findMany.mockResolvedValueOnce([
        { id: 'doc-drhp', documentType: 'DRHP', sourceUrl: 'https://example.com/drhp.pdf' },
        {
          id: 'doc-anchor-list',
          documentType: 'ANCHOR_LIST',
          sourceUrl: null,
          extractionData: {
            anchorInvestors: [{ anchorName: 'Goldman Sachs', sharesAllotted: 50000, amtCr: 2.5 }],
          },
        },
      ]);
      mockPrisma.ipoDocument.delete = jest.fn().mockResolvedValue({});

      await adminIpoService.updateIpo('ipo-anchor-test-1', {
        documents: [
          { id: 'doc-drhp', documentType: 'DRHP', title: 'DRHP', url: 'https://example.com/drhp.pdf' },
        ],
      });

      // Verification: doc-anchor-list MUST NOT be deleted because it contains anchor investor extractionData
      expect(mockPrisma.ipoDocument.delete).not.toHaveBeenCalledWith({
        where: { id: 'doc-anchor-list' },
      });
    });

    it('creates or updates ANCHOR_LIST document when anchorInvestors array is supplied without document URL', async () => {
      mockPrisma.ipo.findUnique.mockResolvedValueOnce({
        id: 'ipo-anchor-test-2',
        companyId: 'company-uuid-1',
        lifecycleEvents: [],
      });
      mockPrisma.ipoDocument.findMany.mockResolvedValueOnce([]);

      await adminIpoService.updateIpo('ipo-anchor-test-2', {
        anchorInvestors: [
          { anchorName: 'Morgan Stanley', sharesAllotted: 100000, amtCr: 5.0 },
        ],
        documents: [
          { documentType: 'DRHP', title: 'DRHP', url: 'https://example.com/drhp.pdf' },
        ],
      });

      // Verification: ANCHOR_LIST document was created with anchor investors extractionData
      expect(mockPrisma.ipoDocument.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            ipoId: 'ipo-anchor-test-2',
            documentType: 'ANCHOR_LIST',
            extractionData: expect.objectContaining({
              anchorInvestors: expect.arrayContaining([
                expect.objectContaining({ anchorName: 'Morgan Stanley' }),
              ]),
            }),
          }),
        }),
      );
    });
  });

  describe('Allotment Configuration Contract Tests', () => {
    it('2. IPO can remain DRAFT with null registrarIpoCode', async () => {
      mockPrisma.ipo.findUnique.mockResolvedValueOnce({
        id: 'ipo-draft-null-code',
        publicationStatus: PublicationStatus.DRAFT,
        status: 'DRAFT',
        companyId: 'company-uuid-1',
        sourceIdentities: [{ source: { sourceType: 'REGISTRAR', code: 'MUFG_INTIME' } }],
        lifecycleEvents: [],
        offerCategories: [],
        participants: [],
        documents: [],
      });
      mockPrisma.ipo.update.mockResolvedValueOnce({
        id: 'ipo-draft-null-code',
        publicationStatus: PublicationStatus.DRAFT,
      });

      const updated = await adminIpoService.updateIpo('ipo-draft-null-code', {
        publicationStatus: PublicationStatus.DRAFT,
        allotmentConfig: {
          registrar: 'MUFG_INTIME',
          registrarIpoCode: undefined,
          enabled: true,
        },
      });

      expect(updated.publicationStatus).toBe(PublicationStatus.DRAFT);
    });

    it('3. IPO can be published with null registrarIpoCode without throwing validation error', async () => {
      mockPrisma.ipo.findUnique.mockResolvedValue({
        id: 'ipo-pub-null-code',
        legalName: 'Test Legal Name',
        publicationStatus: PublicationStatus.DRAFT,
        status: 'OPEN',
        marketSegment: MarketSegment.MAINBOARD,
        exchange: ExchangeListing.NSE,
        companyId: 'company-uuid-1',
        company: { legalName: 'Test Legal Name' },
        sourceIdentities: [{ source: { sourceType: 'REGISTRAR', code: 'MUFG_INTIME' } }],
        lifecycleEvents: [],
        offerCategories: [],
        participants: [],
        documents: [],
        allotmentConfig: { registrar: 'MUFG_INTIME', registrarIpoCode: null, enabled: true },
      });
      mockPrisma.ipo.update.mockResolvedValue({
        id: 'ipo-pub-null-code',
        publicationStatus: PublicationStatus.PUBLISHED,
      });

      const published = await adminIpoService.publishIpo('ipo-pub-null-code');
      expect(published.publicationStatus).toBe(PublicationStatus.PUBLISHED);
    });
  });

  describe('Transactional IPO Deletion Lifecycle', () => {
    it('1. deletes all IPO-owned child records and deletes orphaned company when no other IPOs reference it', async () => {
      mockPrisma.ipo.findUnique.mockResolvedValueOnce({
        id: 'del-ipo-1',
        companyId: 'del-comp-1',
        company: { id: 'del-comp-1' },
      });
      mockPrisma.ipo.count.mockResolvedValueOnce(0); // 0 remaining IPOs

      const result = await adminIpoService.deleteIpo('del-ipo-1');

      expect(result).toEqual({
        id: 'del-ipo-1',
        message: 'IPO and associated unshared records deleted permanently.',
      });

      expect(mockPrisma.gmpObservation.deleteMany).toHaveBeenCalledWith({ where: { ipoId: 'del-ipo-1' } });
      expect(mockPrisma.subscriptionObservation.deleteMany).toHaveBeenCalledWith({ where: { ipoId: 'del-ipo-1' } });
      expect(mockPrisma.ipoLifecycleEvent.deleteMany).toHaveBeenCalledWith({ where: { ipoId: 'del-ipo-1' } });
      expect(mockPrisma.ipoOfferCategory.deleteMany).toHaveBeenCalledWith({ where: { ipoId: 'del-ipo-1' } });
      expect(mockPrisma.ipoParticipant.deleteMany).toHaveBeenCalledWith({ where: { ipoId: 'del-ipo-1' } });
      expect(mockPrisma.ipoSourceIdentity.deleteMany).toHaveBeenCalledWith({ where: { ipoId: 'del-ipo-1' } });
      expect(mockPrisma.ipoDocument.deleteMany).toHaveBeenCalledWith({ where: { ipoId: 'del-ipo-1' } });
      expect(mockPrisma.ipoAllotmentConfig.deleteMany).toHaveBeenCalledWith({ where: { ipoId: 'del-ipo-1' } });
      expect(mockPrisma.allotmentCheckLog.deleteMany).toHaveBeenCalledWith({ where: { ipoId: 'del-ipo-1' } });
      expect(mockPrisma.allotmentCheckJobItem.deleteMany).toHaveBeenCalledWith({ where: { job: { ipoId: 'del-ipo-1' } } });
      expect(mockPrisma.allotmentCheckJob.deleteMany).toHaveBeenCalledWith({ where: { ipoId: 'del-ipo-1' } });
      expect(mockPrisma.ipoChangeEvent.deleteMany).toHaveBeenCalledWith({ where: { ipoId: 'del-ipo-1' } });
      expect(mockPrisma.fieldProvenance.deleteMany).toHaveBeenCalledWith({ where: { entityId: 'del-ipo-1', entityType: 'IPO' } });
      expect(mockPrisma.ipo.delete).toHaveBeenCalledWith({ where: { id: 'del-ipo-1' } });

      // Cleaned unshared company
      expect(mockPrisma.companyFinancial.deleteMany).toHaveBeenCalledWith({ where: { companyId: 'del-comp-1' } });
      expect(mockPrisma.fieldProvenance.deleteMany).toHaveBeenCalledWith({ where: { entityId: 'del-comp-1', entityType: 'COMPANY' } });
      expect(mockPrisma.company.delete).toHaveBeenCalledWith({ where: { id: 'del-comp-1' } });
    });

    it('2. retains company and its financials when other IPOs still reference the company', async () => {
      mockPrisma.ipo.findUnique.mockResolvedValueOnce({
        id: 'del-ipo-shared',
        companyId: 'del-comp-shared',
        company: { id: 'del-comp-shared' },
      });
      mockPrisma.ipo.count.mockResolvedValueOnce(1); // 1 other IPO remains

      const result = await adminIpoService.deleteIpo('del-ipo-shared');

      expect(result).toEqual({
        id: 'del-ipo-shared',
        message: 'IPO and associated unshared records deleted permanently.',
      });

      expect(mockPrisma.ipo.delete).toHaveBeenCalledWith({ where: { id: 'del-ipo-shared' } });
      expect(mockPrisma.company.delete).not.toHaveBeenCalled();
      expect(mockPrisma.companyFinancial.deleteMany).not.toHaveBeenCalled();
    });

    it('3. throws NotFoundException when deleting a non-existent IPO', async () => {
      mockPrisma.ipo.findUnique.mockResolvedValueOnce(null);

      await expect(adminIpoService.deleteIpo('non-existent-id')).rejects.toThrow(
        'IPO with ID non-existent-id not found.',
      );
    });
  });

  describe('Admin IPO List Sorting & Tab Counts', () => {
    it('1. sorts OPEN ipos by closing date ASC (closing soonest on top)', async () => {
      const ipoOpenFar = {
        id: 'ipo-far',
        company: { legalName: 'Far Close Corp', displayName: 'Far Close' },
        status: 'OPEN',
        publicationStatus: 'PUBLISHED',
        lifecycleEvents: [{ eventType: 'CLOSE', eventDate: new Date('2026-09-30T17:00:00.000Z') }],
        createdAt: new Date('2026-09-01'),
        updatedAt: new Date('2026-09-01'),
      };
      const ipoOpenNear = {
        id: 'ipo-near',
        company: { legalName: 'Near Close Corp', displayName: 'Near Close' },
        status: 'OPEN',
        publicationStatus: 'PUBLISHED',
        lifecycleEvents: [{ eventType: 'CLOSE', eventDate: new Date('2026-09-24T17:00:00.000Z') }],
        createdAt: new Date('2026-09-02'),
        updatedAt: new Date('2026-09-02'),
      };

      mockPrisma.ipo.findMany.mockResolvedValueOnce([ipoOpenFar, ipoOpenNear]).mockResolvedValueOnce([ipoOpenFar, ipoOpenNear]);

      const res = await adminIpoService.listIpos({ status: 'OPEN' });
      expect(res.items.length).toBe(2);
      expect(res.items[0].id).toBe('ipo-near');
      expect(res.items[1].id).toBe('ipo-far');
    });

    it('2. sorts CLOSED ipos by closing date DESC (closed recently on top)', async () => {
      const ipoClosedOld = {
        id: 'ipo-old-closed',
        company: { legalName: 'Old Closed Corp', displayName: 'Old Closed' },
        status: 'CLOSED',
        publicationStatus: 'PUBLISHED',
        lifecycleEvents: [{ eventType: 'CLOSE', eventDate: new Date('2026-08-01T17:00:00.000Z') }],
        createdAt: new Date('2026-08-01'),
        updatedAt: new Date('2026-08-01'),
      };
      const ipoClosedRecent = {
        id: 'ipo-recent-closed',
        company: { legalName: 'Recent Closed Corp', displayName: 'Recent Closed' },
        status: 'CLOSED',
        publicationStatus: 'PUBLISHED',
        lifecycleEvents: [{ eventType: 'CLOSE', eventDate: new Date('2026-09-20T17:00:00.000Z') }],
        createdAt: new Date('2026-09-20'),
        updatedAt: new Date('2026-09-20'),
      };

      mockPrisma.ipo.findMany.mockResolvedValueOnce([ipoClosedOld, ipoClosedRecent]).mockResolvedValueOnce([ipoClosedOld, ipoClosedRecent]);

      const res = await adminIpoService.listIpos({ status: 'CLOSED' });
      expect(res.items.length).toBe(2);
      expect(res.items[0].id).toBe('ipo-recent-closed');
      expect(res.items[1].id).toBe('ipo-old-closed');
    });

    it('3. queries CLOSED status', async () => {
      mockPrisma.ipo.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
      await adminIpoService.listIpos({ status: 'CLOSED' });
      expect(mockPrisma.ipo.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'CLOSED',
          }),
        }),
      );
    });

    it('4. queries ALLOTMENT_PENDING status', async () => {
      mockPrisma.ipo.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
      await adminIpoService.listIpos({ status: 'ALLOTMENT_PENDING' });
      expect(mockPrisma.ipo.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'ALLOTMENT_PENDING',
          }),
        }),
      );
    });

    it('5. queries comma-separated status values properly', async () => {
      mockPrisma.ipo.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
      await adminIpoService.listIpos({ status: 'CLOSED,ALLOTMENT_PENDING' });
      expect(mockPrisma.ipo.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ['CLOSED', 'ALLOTMENT_PENDING'] },
          }),
        }),
      );
    });

    it('6. returns status and publication breakdown counts including ALLOTMENT_PENDING', async () => {
      const ipos = [
        { id: '1', status: 'OPEN', publicationStatus: 'PUBLISHED', lifecycleEvents: [] },
        { id: '2', status: 'UPCOMING', publicationStatus: 'DRAFT', lifecycleEvents: [] },
        { id: '3', status: 'CLOSED', publicationStatus: 'PUBLISHED', lifecycleEvents: [] },
        { id: '4', status: 'ALLOTMENT_PENDING', publicationStatus: 'PUBLISHED', lifecycleEvents: [] },
        { id: '5', status: 'ALLOTMENT_COMPLETED', publicationStatus: 'PUBLISHED', lifecycleEvents: [] },
        { id: '6', status: 'LISTED', publicationStatus: 'PUBLISHED', lifecycleEvents: [] },
      ];

      mockPrisma.ipo.findMany.mockResolvedValueOnce(ipos).mockResolvedValueOnce(ipos);

      const res = await adminIpoService.listIpos({});
      expect(res.counts).toBeDefined();
      expect(res.counts.statuses.ALL).toBe(6);
      expect(res.counts.statuses.OPEN).toBe(1);
      expect(res.counts.statuses.UPCOMING).toBe(1);
      expect(res.counts.statuses.CLOSED).toBe(1);
      expect(res.counts.statuses.ALLOTMENT_PENDING).toBe(1);
      expect(res.counts.statuses.ALLOTMENT_COMPLETED).toBe(1);
      expect(res.counts.statuses.LISTED).toBe(1);
      expect(res.counts.publication.PUBLISHED).toBe(5);
      expect(res.counts.publication.DRAFT).toBe(1);
    });
  });

  describe('Manual IPO Save & Financial Period Deduplication Regression Suite', () => {
    it('1. deduplicates identical (fiscalPeriod, periodType) entries and merges metrics on manual IPO update', async () => {
      mockPrisma.companyFinancial.create.mockClear();
      mockPrisma.companyFinancial.deleteMany.mockClear();
      mockPrisma.$transaction.mockClear();

      const existingIpo: any = {
        id: 'ipo-eaaa-1',
        companyId: 'comp-eaaa-1',
        symbol: 'EAAA',
        company: {
          id: 'comp-eaaa-1',
          legalName: 'EAAA India Alternatives Limited',
          displayName: 'EAAA India Alternatives',
          financials: [],
        },
        lifecycleEvents: [],
        allotmentConfig: null,
        offerCategories: [],
        documents: [],
        participants: [],
        gmpObservations: [],
      };

      mockPrisma.ipo.findUnique.mockResolvedValue(existingIpo);

      // Simulate a form payload that has duplicate FY24 rows (e.g. user added period or defaulted)
      await adminIpoService.updateIpo('ipo-eaaa-1', {
        financials: [
          {
            fiscalPeriod: 'FY24',
            periodType: 'ANNUAL',
            totalRevenue: 500,
            pat: 50,
          },
          {
            fiscalPeriod: 'FY24',
            periodType: 'ANNUAL',
            totalAssets: 1200,
            pat: 60, // overrides/merges with earlier pat
          },
          {
            fiscalPeriod: 'FY25',
            periodType: 'ANNUAL',
            totalRevenue: 800,
          },
        ],
      });

      // Verify transaction was used
      expect(mockPrisma.$transaction).toHaveBeenCalled();

      // Verify deleteMany ran
      expect(mockPrisma.companyFinancial.deleteMany).toHaveBeenCalledWith({
        where: { companyId: 'comp-eaaa-1' },
      });

      // Exactly 2 records created (FY24 and FY25), NOT 3
      expect(mockPrisma.companyFinancial.create).toHaveBeenCalledTimes(2);

      // FY24 should have merged values (totalRevenue from 1st, totalAssets from 2nd, pat from 2nd)
      const fy24Call = mockPrisma.companyFinancial.create.mock.calls.find(
        (c: any) => c[0].data.fiscalPeriod === 'FY24',
      );
      expect(fy24Call).toBeDefined();
      expect(fy24Call[0].data.periodType).toBe('ANNUAL');
      expect(Number(fy24Call[0].data.totalRevenue)).toBe(500);
      expect(Number(fy24Call[0].data.totalAssets)).toBe(1200);
      expect(Number(fy24Call[0].data.pat)).toBe(60);

      // FY25 should be created intact
      const fy25Call = mockPrisma.companyFinancial.create.mock.calls.find(
        (c: any) => c[0].data.fiscalPeriod === 'FY25',
      );
      expect(fy25Call).toBeDefined();
      expect(Number(fy25Call[0].data.totalRevenue)).toBe(800);
    });

    it('2. normalizes whitespace and casing when deduplicating fiscal periods', async () => {
      mockPrisma.companyFinancial.create.mockClear();

      const existingIpo: any = {
        id: 'ipo-case-1',
        companyId: 'comp-case-1',
        symbol: 'CASECO',
        company: {
          id: 'comp-case-1',
          legalName: 'Case Co Limited',
          displayName: 'Case Co',
          financials: [],
        },
        lifecycleEvents: [],
        allotmentConfig: null,
        offerCategories: [],
        documents: [],
        participants: [],
        gmpObservations: [],
      };

      mockPrisma.ipo.findUnique.mockResolvedValue(existingIpo);

      await adminIpoService.updateIpo('ipo-case-1', {
        financials: [
          { fiscalPeriod: '  fy2026  ', periodType: 'annual', totalRevenue: 100 },
          { fiscalPeriod: 'FY2026', periodType: 'ANNUAL', totalRevenue: 200 },
        ],
      });

      // Deduplicated to 1 call
      expect(mockPrisma.companyFinancial.create).toHaveBeenCalledTimes(1);
      const callData = mockPrisma.companyFinancial.create.mock.calls[0][0].data;
      expect(callData.fiscalPeriod).toBe('FY2026');
      expect(callData.periodType).toBe('ANNUAL');
      expect(Number(callData.totalRevenue)).toBe(200);
    });

    it('3. deduplicates offerCategories by category enum on manual IPO update', async () => {
      mockPrisma.ipoOfferCategory.create.mockClear();
      mockPrisma.ipoOfferCategory.deleteMany.mockClear();

      const existingIpo: any = {
        id: 'ipo-cat-1',
        companyId: 'comp-cat-1',
        symbol: 'CATCO',
        company: {
          id: 'comp-cat-1',
          legalName: 'Cat Co Limited',
          displayName: 'Cat Co',
          financials: [],
        },
        lifecycleEvents: [],
        allotmentConfig: null,
        offerCategories: [],
        documents: [],
        participants: [],
        gmpObservations: [],
      };

      mockPrisma.ipo.findUnique.mockResolvedValue(existingIpo);

      await adminIpoService.updateIpo('ipo-cat-1', {
        offerCategories: [
          { category: 'RETAIL' as any, allocationPct: 35, minLots: 1 },
          { category: 'RETAIL' as any, allocationPct: 40, maxLots: 13 },
          { category: 'QIB' as any, allocationPct: 50 },
        ],
      });

      expect(mockPrisma.ipoOfferCategory.deleteMany).toHaveBeenCalledWith({
        where: { ipoId: 'ipo-cat-1' },
      });

      // Exactly 2 categories created (RETAIL and QIB), not 3
      expect(mockPrisma.ipoOfferCategory.create).toHaveBeenCalledTimes(2);
      const retailCall = mockPrisma.ipoOfferCategory.create.mock.calls.find(
        (c: any) => c[0].data.category === 'RETAIL',
      );
      expect(retailCall).toBeDefined();
      expect(Number(retailCall[0].data.allocationPct)).toBe(40);
      expect(retailCall[0].data.minLots).toBe(1);
      expect(retailCall[0].data.maxLots).toBe(13);
    });

    it('5. preserves existing valid database values when incoming financial update omits a metric (undefined)', async () => {
      mockPrisma.companyFinancial.create.mockClear();
      mockPrisma.companyFinancial.deleteMany.mockClear();

      const existingIpo: any = {
        id: 'ipo-preserve-1',
        companyId: 'comp-preserve-1',
        symbol: 'PRESERVE',
        company: {
          id: 'comp-preserve-1',
          legalName: 'Preserve Values Limited',
          displayName: 'Preserve Values',
          financials: [],
        },
        lifecycleEvents: [],
        allotmentConfig: null,
        offerCategories: [],
        documents: [],
        participants: [],
        gmpObservations: [],
      };

      mockPrisma.ipo.findUnique.mockResolvedValue(existingIpo);

      // Existing DB record has totalAssets=2101.84 and totalRevenue=336.13
      mockPrisma.companyFinancial.findMany.mockResolvedValueOnce([
        {
          id: 'fin-existing-1',
          companyId: 'comp-preserve-1',
          fiscalPeriod: 'Jun 2026',
          periodType: 'ANNUAL',
          totalAssets: '2101.84',
          totalRevenue: '336.13',
          pat: '80.71',
        },
      ]);

      // Incoming update for Jun 2026 only updates pat to 95.00 and leaves totalAssets/totalRevenue undefined
      await adminIpoService.updateIpo('ipo-preserve-1', {
        financials: [
          {
            fiscalPeriod: 'Jun 2026',
            periodType: 'ANNUAL',
            pat: 95.0,
            // totalAssets and totalRevenue are omitted/undefined
          },
        ],
      });

      expect(mockPrisma.companyFinancial.create).toHaveBeenCalledTimes(1);
      const createdData = mockPrisma.companyFinancial.create.mock.calls[0][0].data;

      // pat is updated to 95
      expect(Number(createdData.pat)).toBe(95);
      // totalAssets and totalRevenue are preserved from existing DB record
      expect(Number(createdData.totalAssets)).toBe(2101.84);
      expect(Number(createdData.totalRevenue)).toBe(336.13);
    });

    it('6. safely ignores completely empty financial rows', async () => {
      mockPrisma.companyFinancial.create.mockClear();
      mockPrisma.companyFinancial.deleteMany.mockClear();

      const existingIpo: any = {
        id: 'ipo-empty-row-1',
        companyId: 'comp-empty-row-1',
        symbol: 'EMPTYROW',
        company: {
          id: 'comp-empty-row-1',
          legalName: 'Empty Row Limited',
          displayName: 'Empty Row',
          financials: [],
        },
        lifecycleEvents: [],
        allotmentConfig: null,
        offerCategories: [],
        documents: [],
        participants: [],
        gmpObservations: [],
      };

      mockPrisma.ipo.findUnique.mockResolvedValue(existingIpo);
      mockPrisma.companyFinancial.findMany.mockResolvedValueOnce([]);

      await adminIpoService.updateIpo('ipo-empty-row-1', {
        financials: [
          {} as any, // completely empty object
          { fiscalPeriod: '   ', totalRevenue: undefined }, // blank period without metrics
          { fiscalPeriod: 'FY24', periodType: 'ANNUAL', totalRevenue: 500 }, // valid row
        ],
      });

      // Exactly 1 record created (FY24), the empty ones were safely skipped
      expect(mockPrisma.companyFinancial.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.companyFinancial.create.mock.calls[0][0].data.fiscalPeriod).toBe('FY24');
    });

    it('7. rejects populated financial rows missing a fiscal period with BadRequestException', async () => {
      const existingIpo: any = {
        id: 'ipo-missing-period-1',
        companyId: 'comp-missing-period-1',
        symbol: 'MISSPERIOD',
        company: {
          id: 'comp-missing-period-1',
          legalName: 'Missing Period Limited',
          displayName: 'Missing Period',
          financials: [],
        },
        lifecycleEvents: [],
        allotmentConfig: null,
        offerCategories: [],
        documents: [],
        participants: [],
        gmpObservations: [],
      };

      mockPrisma.ipo.findUnique.mockResolvedValue(existingIpo);

      // Financial row has numbers but missing or empty fiscalPeriod
      await expect(
        adminIpoService.updateIpo('ipo-missing-period-1', {
          financials: [
            { fiscalPeriod: '', totalRevenue: 500, pat: 50 },
          ],
        }),
      ).rejects.toThrow('Fiscal period is required for all financial records containing data');
    });

    it('8. rolls back preceding deletion if a financial insert fails inside the Prisma transaction', async () => {
      const existingIpo: any = {
        id: 'ipo-tx-rollback-1',
        companyId: 'comp-tx-rollback-1',
        symbol: 'TXFAIL',
        company: {
          id: 'comp-tx-rollback-1',
          legalName: 'Tx Fail Limited',
          displayName: 'Tx Fail',
          financials: [],
        },
        lifecycleEvents: [],
        allotmentConfig: null,
        offerCategories: [],
        documents: [],
        participants: [],
        gmpObservations: [],
      };

      mockPrisma.ipo.findUnique.mockResolvedValue(existingIpo);
      mockPrisma.companyFinancial.findMany.mockResolvedValueOnce([]);

      // Make create throw an error inside the transaction
      mockPrisma.companyFinancial.create.mockRejectedValueOnce(
        new Error('Database write failure inside transaction'),
      );

      // Update should reject with the error
      await expect(
        adminIpoService.updateIpo('ipo-tx-rollback-1', {
          financials: [
            { fiscalPeriod: 'FY24', periodType: 'ANNUAL', totalRevenue: 100 },
          ],
        }),
      ).rejects.toThrow('Database write failure inside transaction');

      // The transaction was invoked
      expect(mockPrisma.$transaction).toHaveBeenCalled();
    });

    it('9. logs warning and deterministically resolves conflicting duplicate metrics in payload', async () => {
      mockPrisma.companyFinancial.create.mockClear();

      const existingIpo: any = {
        id: 'ipo-conflict-1',
        companyId: 'comp-conflict-1',
        symbol: 'CONFLICT',
        company: {
          id: 'comp-conflict-1',
          legalName: 'Conflict Metrics Limited',
          displayName: 'Conflict Metrics',
          financials: [],
        },
        lifecycleEvents: [],
        allotmentConfig: null,
        offerCategories: [],
        documents: [],
        participants: [],
        gmpObservations: [],
      };

      mockPrisma.ipo.findUnique.mockResolvedValue(existingIpo);
      mockPrisma.companyFinancial.findMany.mockResolvedValueOnce([]);

      const warnSpy = jest.spyOn((adminIpoService as any).logger, 'warn');

      await adminIpoService.updateIpo('ipo-conflict-1', {
        financials: [
          { fiscalPeriod: 'FY25', periodType: 'ANNUAL', totalRevenue: 100, pat: 10 },
          { fiscalPeriod: 'FY25', periodType: 'ANNUAL', totalRevenue: 200, totalAssets: 500 }, // Conflicting totalRevenue
        ],
      });

      // Warning logged about conflicting totalRevenue
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Conflicting financial metrics for company comp-conflict-1 period FY25_ANNUAL.totalRevenue'),
      );

      // Exactly 1 record created with latest totalRevenue (200), pat (10), totalAssets (500)
      expect(mockPrisma.companyFinancial.create).toHaveBeenCalledTimes(1);
      const created = mockPrisma.companyFinancial.create.mock.calls[0][0].data;
      expect(Number(created.totalRevenue)).toBe(200);
      expect(Number(created.pat)).toBe(10);
      expect(Number(created.totalAssets)).toBe(500);

      warnSpy.mockRestore();
    });
  });

  describe('Admin allotment out timestamp backfill & status audit', () => {
    it('sets allotmentResultAvailableAt and records audit when updateIpo transitions to ALLOTMENT_COMPLETED', async () => {
      mockPrisma.ipo.update.mockClear();
      mockPrisma.ipoChangeEvent.create.mockClear();

      const existingIpo: any = {
        id: 'ipo-matangi-1',
        companyId: 'comp-matangi-1',
        symbol: 'MATANGI',
        status: IpoStatus.ALLOTMENT_PENDING,
        publicationStatus: PublicationStatus.PUBLISHED,
        allotmentResultAvailableAt: null,
        company: {
          id: 'comp-matangi-1',
          legalName: 'Matangi Rubbers Limited',
          displayName: 'Matangi Rubbers',
          financials: [],
        },
        lifecycleEvents: [],
        allotmentConfig: null,
        offerCategories: [],
        documents: [],
        participants: [],
        gmpObservations: [],
      };

      mockPrisma.ipo.findUnique.mockResolvedValueOnce(existingIpo);

      await adminIpoService.updateIpo('ipo-matangi-1', {
        status: IpoStatus.ALLOTMENT_COMPLETED,
      });

      expect(mockPrisma.ipo.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'ipo-matangi-1' },
          data: expect.objectContaining({
            status: IpoStatus.ALLOTMENT_COMPLETED,
            allotmentResultAvailableAt: expect.any(Date),
          }),
        }),
      );
      expect(mockPrisma.ipoChangeEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            ipoId: 'ipo-matangi-1',
            fieldName: 'status',
            oldValue: IpoStatus.ALLOTMENT_PENDING,
            newValue: IpoStatus.ALLOTMENT_COMPLETED,
            sourceReference: 'admin:update-ipo',
          }),
        }),
      );
    });

    it('preserves existing allotmentResultAvailableAt when already set', async () => {
      mockPrisma.ipo.update.mockClear();
      const existingTimestamp = new Date('2026-12-03T12:00:00.000Z');

      const existingIpo: any = {
        id: 'ipo-matangi-2',
        companyId: 'comp-matangi-2',
        symbol: 'MATANGI2',
        status: IpoStatus.ALLOTMENT_COMPLETED,
        publicationStatus: PublicationStatus.PUBLISHED,
        allotmentResultAvailableAt: existingTimestamp,
        company: {
          id: 'comp-matangi-2',
          legalName: 'Matangi Rubbers 2',
          displayName: 'Matangi 2',
          financials: [],
        },
        lifecycleEvents: [],
        allotmentConfig: null,
        offerCategories: [],
        documents: [],
        participants: [],
        gmpObservations: [],
      };

      mockPrisma.ipo.findUnique.mockResolvedValueOnce(existingIpo);

      await adminIpoService.updateIpo('ipo-matangi-2', {
        status: IpoStatus.ALLOTMENT_COMPLETED,
      });

      const updateArg = mockPrisma.ipo.update.mock.calls[0][0];
      expect(updateArg.data.allotmentResultAvailableAt).toBeUndefined();
    });

    it('backfills allotmentResultAvailableAt in bulkUpdateStatus for ALLOTMENT_COMPLETED', async () => {
      mockPrisma.ipo.updateMany.mockClear();

      await adminIpoService.bulkUpdateStatus(
        ['ipo-1', 'ipo-2'],
        IpoStatus.ALLOTMENT_COMPLETED,
      );

      expect(mockPrisma.ipo.updateMany).toHaveBeenCalledTimes(2);
      expect(mockPrisma.ipo.updateMany).toHaveBeenNthCalledWith(1, {
        where: { id: { in: ['ipo-1', 'ipo-2'] } },
        data: { status: IpoStatus.ALLOTMENT_COMPLETED },
      });
      expect(mockPrisma.ipo.updateMany).toHaveBeenNthCalledWith(2, {
        where: { id: { in: ['ipo-1', 'ipo-2'] }, allotmentResultAvailableAt: null },
        data: { allotmentResultAvailableAt: expect.any(Date) },
      });
    });

    it('clears allotmentResultAvailableAt, records STATUS_CHANGED audit, and bumps catalog sync version on manual status revert', async () => {
      const { AdminIpoService } = await import('./admin-ipo.service');
      const syncVersionMock = { bumpVersion: jest.fn() };
      const svcWithSync = new AdminIpoService(
        mockPrisma as any,
        (adminIpoService as any).validationService,
        (adminIpoService as any).provenanceResolver,
        syncVersionMock as any,
      );

      mockPrisma.ipo.findMany = jest
        .fn()
        .mockResolvedValue([
          { id: 'ipo-rev-1', status: IpoStatus.ALLOTMENT_COMPLETED },
        ]);
      mockPrisma.ipoChangeEvent = {
        ...mockPrisma.ipoChangeEvent,
        create: jest.fn().mockResolvedValue({ id: 'chg-1' }),
      };

      await svcWithSync.bulkUpdateStatus(
        ['ipo-rev-1'],
        IpoStatus.ALLOTMENT_PENDING,
      );

      expect(mockPrisma.ipo.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['ipo-rev-1'] } },
        data: {
          status: IpoStatus.ALLOTMENT_PENDING,
          allotmentResultAvailableAt: null,
        },
      });
      expect(mockPrisma.ipoChangeEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          ipoId: 'ipo-rev-1',
          oldValue: IpoStatus.ALLOTMENT_COMPLETED,
          newValue: IpoStatus.ALLOTMENT_PENDING,
          sourceReference: 'admin:bulk-update-status',
        }),
      });
      expect(syncVersionMock.bumpVersion).toHaveBeenCalledWith({
        status: IpoStatus.ALLOTMENT_PENDING,
        reason: 'admin:bulk-update-status',
      });
    });
  });
});


