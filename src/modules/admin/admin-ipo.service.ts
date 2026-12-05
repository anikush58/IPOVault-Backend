import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  DocumentType,
  ExchangeListing,
  IpoStatus,
  MarketSegment,
  Prisma,
  PublicationStatus,
  SourceType,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { deriveIpoStatus } from '../discovery/canonicalizer.service';
import { recordStatusChangeAudit } from '../ipos/ipo-lifecycle.policy';
import { IpoSyncVersionService } from '../ipos/ipo-sync-version.service';
import {
  AdminIpoQueryDto,
  ConfigureAllotmentDto,
  CreateAdminIpoDto,
  UpdateAdminIpoDto,
} from './admin-ipo.dto';
import { AdminValidationService } from './admin-validation.service';
import { AdminProvenanceResolver } from './admin-provenance.resolver';

@Injectable()
export class AdminIpoService {
  private readonly logger = new Logger(AdminIpoService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly validationService: AdminValidationService,
    private readonly provenanceResolver: AdminProvenanceResolver,
    @Optional() private readonly ipoSyncVersion?: IpoSyncVersionService,
  ) {}

  /**
   * Helper to ensure an 'ADMIN' source record exists for provenance recording.
   */
  private async getAdminSourceId(): Promise<string> {
    const source = await this.prisma.source.upsert({
      where: { code: 'ADMIN' },
      update: {},
      create: {
        code: 'ADMIN',
        name: 'Admin Manual Review',
        sourceType: 'OFFICIAL_FILING',
        priority: 1,
      },
    });
    return source.id;
  }

  /**
   * Links an IPO to the 'ADMIN' SourceIdentity to mark it as admin-managed.
   */
  private async ensureAdminSourceIdentity(
    ipoId: string,
    symbol?: string | null,
  ): Promise<void> {
    const adminSourceId = await this.getAdminSourceId();
    await this.prisma.ipoSourceIdentity.upsert({
      where: {
        ipoId_sourceId: {
          ipoId,
          sourceId: adminSourceId,
        },
      },
      update: {
        ...(symbol !== undefined ? { symbol: symbol?.trim() || null } : {}),
      },
      create: {
        ipoId,
        sourceId: adminSourceId,
        externalId: ipoId,
        symbol: symbol?.trim() || null,
      },
    });
  }

  /**
   * Creates a new DRAFT IPO with associated Company.
   */
  async createIpo(dto: CreateAdminIpoDto) {
    const adminSourceId = await this.getAdminSourceId();
    const legalName = dto.legalName.trim();
    const displayName = dto.displayName?.trim() || legalName;

    // Check if Company already exists by CIN or Legal Name with strict ambiguity detection
    const cin = dto.cin?.trim() || null;
    let company: any = null;

    const companiesByCin = cin
      ? await this.prisma.company.findMany({
          where: { cin: { equals: cin, mode: 'insensitive' } },
        })
      : [];
    if (companiesByCin.length > 1) {
      throw new BadRequestException(
        `Ambiguous company match: multiple existing companies match CIN '${cin}'.`,
      );
    }
    const companyByCin = companiesByCin[0] || null;

    const companiesByName = await this.prisma.company.findMany({
      where: { legalName: { equals: legalName, mode: 'insensitive' } },
    });
    if (companiesByName.length > 1) {
      throw new BadRequestException(
        `Ambiguous company match: multiple existing companies match Legal Name '${legalName}'.`,
      );
    }
    const companyByName = companiesByName[0] || null;

    if (companyByCin && companyByName && companyByCin.id !== companyByName.id) {
      throw new BadRequestException(
        `Ambiguous company match: CIN '${cin}' and Legal Name '${legalName}' match different existing companies.`,
      );
    }
    if (cin && companyByName && companyByName.cin && companyByName.cin !== cin) {
      throw new BadRequestException(
        `Ambiguous company match: existing company with Legal Name '${legalName}' has CIN '${companyByName.cin}', which conflicts with supplied CIN '${cin}'.`,
      );
    }

    company = companyByCin || companyByName;

    if (!company) {
      company = await this.prisma.company.create({
        data: {
          legalName,
          displayName,
          cin: dto.cin?.trim() || null,
          website: dto.website?.trim() || null,
          industry: dto.industry?.trim() || null,
          sector: dto.sector?.trim() || null,
          aboutDescription: dto.aboutDescription?.trim() || null,
          phone: dto.phone?.trim() || null,
          email: dto.email?.trim() || null,
          contactPerson: dto.contactPerson?.trim() || null,
          logoUrl: dto.logoUrl?.trim() || null,
        },
      });
    } else {
      await this.prisma.company.update({
        where: { id: company.id },
        data: {
          ...(dto.website !== undefined ? { website: dto.website?.trim() || null } : {}),
          ...(dto.industry !== undefined ? { industry: dto.industry?.trim() || null } : {}),
          ...(dto.sector !== undefined ? { sector: dto.sector?.trim() || null } : {}),
          ...(dto.aboutDescription !== undefined ? { aboutDescription: dto.aboutDescription?.trim() || null } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone?.trim() || null } : {}),
          ...(dto.email !== undefined ? { email: dto.email?.trim() || null } : {}),
          ...(dto.contactPerson !== undefined ? { contactPerson: dto.contactPerson?.trim() || null } : {}),
          ...(dto.logoUrl !== undefined ? { logoUrl: dto.logoUrl?.trim() || null } : {}),
        },
      });
    }

    // Derive canonical lifecycle status from open/close dates if status is absent or DRAFT
    const derivedStatus = deriveIpoStatus({
      explicitStatus: dto.status,
      openDate: dto.openDate,
      closeDate: dto.closeDate,
    });

    const ipo = await this.prisma.ipo.create({
      data: {
        companyId: company.id,
        marketSegment: dto.marketSegment || MarketSegment.MAINBOARD,
        exchange: dto.exchange || ExchangeListing.NSE,
        status: derivedStatus,
        publicationStatus: dto.publicationStatus || PublicationStatus.DRAFT,
        symbol: dto.symbol?.trim() || null,
        priceBandLow:
          dto.priceBandLow !== undefined
            ? new Prisma.Decimal(dto.priceBandLow)
            : null,
        priceBandHigh:
          dto.priceBandHigh !== undefined
            ? new Prisma.Decimal(dto.priceBandHigh)
            : null,
        lotSize: dto.lotSize || null,
        listingPrice:
          dto.listingPrice !== undefined && dto.listingPrice !== null
            ? new Prisma.Decimal(dto.listingPrice)
            : null,
        listingGainPct: (() => {
          if (dto.listingGainPct !== undefined && dto.listingGainPct !== null) return new Prisma.Decimal(dto.listingGainPct);
          const issuePrice = dto.priceBandHigh || dto.priceBandLow || 0;
          if (dto.listingPrice && issuePrice > 0) {
            return new Prisma.Decimal((((dto.listingPrice - issuePrice) / issuePrice) * 100).toFixed(2));
          }
          return null;
        })(),
        profitAmount: (() => {
          if (dto.profitAmount !== undefined && dto.profitAmount !== null) return new Prisma.Decimal(dto.profitAmount);
          const issuePrice = dto.priceBandHigh || dto.priceBandLow || 0;
          if (dto.listingPrice && issuePrice > 0) {
            const lot = dto.lotSize || 1;
            return new Prisma.Decimal(((dto.listingPrice - issuePrice) * lot).toFixed(2));
          }
          return null;
        })(),
        profitPercentage: (() => {
          if (dto.profitPercentage !== undefined && dto.profitPercentage !== null) return new Prisma.Decimal(dto.profitPercentage);
          if (dto.listingGainPct !== undefined && dto.listingGainPct !== null) return new Prisma.Decimal(dto.listingGainPct);
          const issuePrice = dto.priceBandHigh || dto.priceBandLow || 0;
          if (dto.listingPrice && issuePrice > 0) {
            return new Prisma.Decimal((((dto.listingPrice - issuePrice) / issuePrice) * 100).toFixed(2));
          }
          return null;
        })(),
        issueSize:
          dto.issueSize !== undefined
            ? new Prisma.Decimal(dto.issueSize)
            : null,
        freshIssueSize:
          dto.freshIssueSize !== undefined
            ? new Prisma.Decimal(dto.freshIssueSize)
            : null,
        ofsSize:
          dto.ofsSize !== undefined
            ? new Prisma.Decimal(dto.ofsSize)
            : null,
        issueShareCount:
          dto.issueShareCount !== undefined
            ? new Prisma.Decimal(dto.issueShareCount)
            : null,
        freshIssueShareCount:
          dto.freshIssueShareCount !== undefined
            ? new Prisma.Decimal(dto.freshIssueShareCount)
            : null,
        ofsShareCount:
          dto.ofsShareCount !== undefined
            ? new Prisma.Decimal(dto.ofsShareCount)
            : null,
        faceValue:
          dto.faceValue !== undefined
            ? new Prisma.Decimal(dto.faceValue)
            : null,
        preIpoEps: dto.preIpoEps !== undefined && dto.preIpoEps !== null ? new Prisma.Decimal(dto.preIpoEps) : null,
        postIpoEps: dto.postIpoEps !== undefined && dto.postIpoEps !== null ? new Prisma.Decimal(dto.postIpoEps) : null,
        preIpoPe: dto.preIpoPe !== undefined && dto.preIpoPe !== null ? new Prisma.Decimal(dto.preIpoPe) : null,
        postIpoPe: dto.postIpoPe !== undefined && dto.postIpoPe !== null ? new Prisma.Decimal(dto.postIpoPe) : null,
        preIpoPromoterHolding: dto.preIpoPromoterHolding !== undefined && dto.preIpoPromoterHolding !== null ? new Prisma.Decimal(dto.preIpoPromoterHolding) : null,
        postIpoPromoterHolding: dto.postIpoPromoterHolding !== undefined && dto.postIpoPromoterHolding !== null ? new Prisma.Decimal(dto.postIpoPromoterHolding) : null,
        preIpoMarketCap: dto.preIpoMarketCap !== undefined && dto.preIpoMarketCap !== null ? new Prisma.Decimal(dto.preIpoMarketCap) : null,
        postIpoMarketCap: dto.postIpoMarketCap !== undefined && dto.postIpoMarketCap !== null ? new Prisma.Decimal(dto.postIpoMarketCap) : null,
      },
      include: { company: true },
    });

    // Create lifecycle events if dates provided
    await this.updateLifecycleEvents(ipo.id, {
      openDate: dto.openDate,
      closeDate: dto.closeDate,
      listingDate: dto.listingDate,
      allotmentDate: dto.allotmentDate,
      refundDate: dto.refundDate,
    });

    if (dto.offerCategories && dto.offerCategories.length > 0) {
      await this.saveOfferCategories(ipo.id, dto.offerCategories);
    }
    if (dto.financials && dto.financials.length > 0) {
      await this.saveFinancials(company.id, dto.financials);
    }
    if (dto.participants && dto.participants.length > 0) {
      await this.saveParticipants(ipo.id, dto.participants);
    }
    if (dto.allotmentConfig) {
      await this.configureAllotment(ipo.id, dto.allotmentConfig);
    }
    if (dto.gmp) {
      await this.saveGmpObservation(ipo.id, dto.gmp, adminSourceId);
    }
    if (dto.subscription && dto.subscription.length > 0) {
      await this.saveSubscriptionObservations(ipo.id, dto.subscription, adminSourceId);
    }
    await this.saveDocuments(ipo.id, dto);

    // Save field provenance for created fields
    await this.recordFieldProvenance(
      ipo.id,
      company.id,
      dto,
      adminSourceId,
      'ADMIN_CREATE',
    );

    // Link ADMIN source identity to mark as admin-managed
    await this.ensureAdminSourceIdentity(ipo.id, ipo.symbol);

    this.ipoSyncVersion?.bumpVersion({
      ipoId: ipo.id,
      status: ipo.status,
      reason: 'admin:create-ipo',
    });

    return this.getIpoDetail(ipo.id);
  }

  /**
   * Updates an existing IPO and its Company details.
   */
  async updateIpo(id: string, dto: UpdateAdminIpoDto) {
    const adminSourceId = await this.getAdminSourceId();
    const existing = await this.prisma.ipo.findUnique({
      where: { id },
      include: { company: true, lifecycleEvents: true },
    });

    if (!existing) {
      throw new NotFoundException(`IPO with ID '${id}' not found`);
    }

    // Update company if any company field is provided
    if (
      (dto.legalName && dto.legalName.trim() !== '') ||
      (dto.displayName && dto.displayName.trim() !== '') ||
      dto.cin !== undefined ||
      dto.website !== undefined ||
      dto.industry !== undefined ||
      dto.sector !== undefined ||
      dto.aboutDescription !== undefined ||
      dto.phone !== undefined ||
      dto.email !== undefined ||
      dto.contactPerson !== undefined ||
      dto.logoUrl !== undefined
    ) {
      await this.prisma.company.update({
        where: { id: existing.companyId },
        data: {
          ...(dto.legalName && dto.legalName.trim() !== '' ? { legalName: dto.legalName.trim() } : {}),
          ...(dto.displayName && dto.displayName.trim() !== '' ? { displayName: dto.displayName.trim() } : {}),
          ...(dto.cin !== undefined ? { cin: dto.cin?.trim() || null } : {}),
          ...(dto.website !== undefined ? { website: dto.website?.trim() || null } : {}),
          ...(dto.industry !== undefined ? { industry: dto.industry?.trim() || null } : {}),
          ...(dto.sector !== undefined ? { sector: dto.sector?.trim() || null } : {}),
          ...(dto.aboutDescription !== undefined ? { aboutDescription: dto.aboutDescription?.trim() || null } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone?.trim() || null } : {}),
          ...(dto.email !== undefined ? { email: dto.email?.trim() || null } : {}),
          ...(dto.contactPerson !== undefined ? { contactPerson: dto.contactPerson?.trim() || null } : {}),
          ...(dto.logoUrl !== undefined ? { logoUrl: dto.logoUrl?.trim() || null } : {}),
        },
      });
    }

    // Derive status if openDate/closeDate provided or status explicitly updated
    const openEvent = existing.lifecycleEvents.find(
      (e) => e.eventType === 'OPEN',
    );
    const closeEvent = existing.lifecycleEvents.find(
      (e) => e.eventType === 'CLOSE',
    );

    const openDate = dto.openDate !== undefined ? dto.openDate : openEvent?.eventDate.toISOString();
    const closeDate = dto.closeDate !== undefined ? dto.closeDate : closeEvent?.eventDate.toISOString();

    const derivedStatus = deriveIpoStatus({
      explicitStatus: dto.status,
      currentStatus: existing.status,
      openDate,
      closeDate,
    });

    const isPreAllotmentStatus =
      derivedStatus === IpoStatus.UPCOMING ||
      derivedStatus === IpoStatus.OPEN ||
      derivedStatus === IpoStatus.CLOSING_TODAY ||
      derivedStatus === IpoStatus.CLOSED ||
      derivedStatus === IpoStatus.ALLOTMENT_PENDING;

    await this.prisma.ipo.update({
      where: { id },
      data: {
        ...(dto.marketSegment ? { marketSegment: dto.marketSegment } : {}),
        ...(dto.exchange ? { exchange: dto.exchange } : {}),
        status: derivedStatus,
        ...(derivedStatus === IpoStatus.ALLOTMENT_COMPLETED &&
        !existing.allotmentResultAvailableAt
          ? { allotmentResultAvailableAt: new Date() }
          : derivedStatus !== existing.status &&
              isPreAllotmentStatus &&
              existing.allotmentResultAvailableAt
            ? { allotmentResultAvailableAt: null }
            : {}),
        ...(dto.publicationStatus
          ? { publicationStatus: dto.publicationStatus }
          : {}),
        ...(dto.symbol !== undefined ? { symbol: dto.symbol?.trim() || null } : {}),
        ...(dto.priceBandLow !== undefined
          ? {
              priceBandLow:
                dto.priceBandLow !== null
                  ? new Prisma.Decimal(dto.priceBandLow)
                  : null,
            }
          : {}),
        ...(dto.priceBandHigh !== undefined
          ? {
              priceBandHigh:
                dto.priceBandHigh !== null
                  ? new Prisma.Decimal(dto.priceBandHigh)
                  : null,
            }
          : {}),
        ...(dto.lotSize !== undefined ? { lotSize: dto.lotSize } : {}),
        ...(dto.listingPrice !== undefined
          ? {
              listingPrice:
                dto.listingPrice !== null
                  ? new Prisma.Decimal(dto.listingPrice)
                  : null,
            }
          : {}),
        ...(dto.listingGainPct !== undefined
          ? {
              listingGainPct:
                dto.listingGainPct !== null
                  ? new Prisma.Decimal(dto.listingGainPct)
                  : null,
            }
          : (dto.listingPrice !== undefined && dto.listingPrice !== null ? {
              listingGainPct: (() => {
                const issuePrice = dto.priceBandHigh || (existing.priceBandHigh ? Number(existing.priceBandHigh) : (dto.priceBandLow || (existing.priceBandLow ? Number(existing.priceBandLow) : 0)));
                return issuePrice > 0 ? new Prisma.Decimal((((dto.listingPrice - issuePrice) / issuePrice) * 100).toFixed(2)) : null;
              })()
            } : {})),
        ...(dto.profitAmount !== undefined
          ? {
              profitAmount:
                dto.profitAmount !== null
                  ? new Prisma.Decimal(dto.profitAmount)
                  : null,
            }
          : (dto.listingPrice !== undefined && dto.listingPrice !== null ? {
              profitAmount: (() => {
                const issuePrice = dto.priceBandHigh || (existing.priceBandHigh ? Number(existing.priceBandHigh) : (dto.priceBandLow || (existing.priceBandLow ? Number(existing.priceBandLow) : 0)));
                const lot = dto.lotSize || existing.lotSize || 1;
                return issuePrice > 0 ? new Prisma.Decimal(((dto.listingPrice - issuePrice) * lot).toFixed(2)) : null;
              })()
            } : {})),
        ...(dto.profitPercentage !== undefined
          ? {
              profitPercentage:
                dto.profitPercentage !== null
                  ? new Prisma.Decimal(dto.profitPercentage)
                  : null,
            }
          : (dto.listingPrice !== undefined && dto.listingPrice !== null ? {
              profitPercentage: (() => {
                const issuePrice = dto.priceBandHigh || (existing.priceBandHigh ? Number(existing.priceBandHigh) : (dto.priceBandLow || (existing.priceBandLow ? Number(existing.priceBandLow) : 0)));
                return issuePrice > 0 ? new Prisma.Decimal((((dto.listingPrice - issuePrice) / issuePrice) * 100).toFixed(2)) : null;
              })()
            } : {})),
        ...(dto.preIpoEps !== undefined ? { preIpoEps: dto.preIpoEps !== null ? new Prisma.Decimal(dto.preIpoEps) : null } : {}),
        ...(dto.postIpoEps !== undefined ? { postIpoEps: dto.postIpoEps !== null ? new Prisma.Decimal(dto.postIpoEps) : null } : {}),
        ...(dto.preIpoPe !== undefined ? { preIpoPe: dto.preIpoPe !== null ? new Prisma.Decimal(dto.preIpoPe) : null } : {}),
        ...(dto.postIpoPe !== undefined ? { postIpoPe: dto.postIpoPe !== null ? new Prisma.Decimal(dto.postIpoPe) : null } : {}),
        ...(dto.preIpoPromoterHolding !== undefined ? { preIpoPromoterHolding: dto.preIpoPromoterHolding !== null ? new Prisma.Decimal(dto.preIpoPromoterHolding) : null } : {}),
        ...(dto.postIpoPromoterHolding !== undefined ? { postIpoPromoterHolding: dto.postIpoPromoterHolding !== null ? new Prisma.Decimal(dto.postIpoPromoterHolding) : null } : {}),
        ...(dto.preIpoMarketCap !== undefined ? { preIpoMarketCap: dto.preIpoMarketCap !== null ? new Prisma.Decimal(dto.preIpoMarketCap) : null } : {}),
        ...(dto.postIpoMarketCap !== undefined ? { postIpoMarketCap: dto.postIpoMarketCap !== null ? new Prisma.Decimal(dto.postIpoMarketCap) : null } : {}),
        ...(dto.issueSize !== undefined
          ? {
              issueSize:
                dto.issueSize !== null
                  ? new Prisma.Decimal(dto.issueSize)
                  : null,
            }
          : {}),
        ...(dto.freshIssueSize !== undefined
          ? {
              freshIssueSize:
                dto.freshIssueSize !== null
                  ? new Prisma.Decimal(dto.freshIssueSize)
                  : null,
            }
          : {}),
        ...(dto.ofsSize !== undefined
          ? {
              ofsSize:
                dto.ofsSize !== null
                  ? new Prisma.Decimal(dto.ofsSize)
                  : null,
            }
          : {}),
        ...(dto.issueShareCount !== undefined
          ? {
              issueShareCount:
                dto.issueShareCount !== null
                  ? new Prisma.Decimal(dto.issueShareCount)
                  : null,
            }
          : {}),
        ...(dto.freshIssueShareCount !== undefined
          ? {
              freshIssueShareCount:
                dto.freshIssueShareCount !== null
                  ? new Prisma.Decimal(dto.freshIssueShareCount)
                  : null,
            }
          : {}),
        ...(dto.ofsShareCount !== undefined
          ? {
              ofsShareCount:
                dto.ofsShareCount !== null
                  ? new Prisma.Decimal(dto.ofsShareCount)
                  : null,
            }
          : {}),
        ...(dto.faceValue !== undefined
          ? {
              faceValue:
                dto.faceValue !== null
                  ? new Prisma.Decimal(dto.faceValue)
                  : null,
            }
          : {}),
      },
    });

    if (derivedStatus !== existing.status) {
      await recordStatusChangeAudit(this.prisma, {
        ipoId: id,
        fromStatus: existing.status,
        toStatus: derivedStatus,
        sourceCode: 'ADMIN',
        sourceReference: 'admin:update-ipo',
      });
    }

    if (
      dto.openDate !== undefined ||
      dto.closeDate !== undefined ||
      dto.listingDate !== undefined ||
      dto.allotmentDate !== undefined ||
      dto.refundDate !== undefined
    ) {
      await this.updateLifecycleEvents(id, {
        openDate: dto.openDate,
        closeDate: dto.closeDate,
        listingDate: dto.listingDate,
        allotmentDate: dto.allotmentDate,
        refundDate: dto.refundDate,
      });
    }

    if (dto.offerCategories !== undefined) {
      await this.saveOfferCategories(id, dto.offerCategories);
    }
    if (dto.financials !== undefined) {
      await this.saveFinancials(existing.companyId, dto.financials);
    }
    if (dto.participants !== undefined) {
      await this.saveParticipants(id, dto.participants);
    }
    if (dto.allotmentConfig !== undefined) {
      await this.configureAllotment(id, dto.allotmentConfig);
    }
    if (dto.gmp !== undefined && dto.gmp !== null) {
      await this.saveGmpObservation(id, dto.gmp, adminSourceId);
    }
    if (dto.subscription !== undefined) {
      await this.saveSubscriptionObservations(id, dto.subscription, adminSourceId);
    }
    await this.saveDocuments(id, dto);

    await this.recordFieldProvenance(
      id,
      existing.companyId,
      dto,
      adminSourceId,
      'ADMIN_UPDATE',
    );

    await this.ensureAdminSourceIdentity(id, dto.symbol);

    this.ipoSyncVersion?.bumpVersion({
      ipoId: id,
      status: derivedStatus,
      reason: 'admin:update-ipo',
    });

    return this.getIpoDetail(id);
  }

  /**
   * Full admin detail view (incorporates canonical data, publication state, documents, validation, allotment config).
   */
  async getIpoDetail(id: string) {
    const ipo = await this.prisma.ipo.findUnique({
      where: { id },
      include: {
        company: {
          include: {
            financials: {
              orderBy: { createdAt: 'desc' },
            },
          },
        },
        lifecycleEvents: true,
        documents: true,
        allotmentConfig: true,
        offerCategories: true,
        participants: {
          orderBy: { displayOrder: 'asc' },
        },
        gmpObservations: {
          orderBy: { observedAt: 'desc' },
          take: 1,
        },
        subscriptionObservations: {
          orderBy: { observedAt: 'desc' },
          take: 20,
        },
        sourceIdentities: { include: { source: true } },
      },
    });

    if (!ipo) {
      throw new NotFoundException(`IPO with ID '${id}' not found`);
    }

    const openEvent = ipo.lifecycleEvents.find((e) => e.eventType === 'OPEN');
    const closeEvent = ipo.lifecycleEvents.find((e) => e.eventType === 'CLOSE');
    const listingEvent = ipo.lifecycleEvents.find(
      (e) => e.eventType === 'LISTING',
    );
    const allotmentEvent = ipo.lifecycleEvents.find(
      (e) => e.eventType === 'BASIS_OF_ALLOTMENT',
    );
    const refundEvent = ipo.lifecycleEvents.find(
      (e) => e.eventType === 'REFUND_INITIATION',
    );

    const provenances = await this.prisma.fieldProvenance.findMany({
      where: {
        OR: [
          { entityType: 'IPO', entityId: ipo.id },
          { entityType: 'COMPANY', entityId: ipo.companyId },
        ],
      },
      include: { source: true },
      orderBy: { retrievedAt: 'desc' },
    });

    const anchorDoc = (ipo.documents ?? []).find((d) => d.documentType === 'ANCHOR_LIST');
    const anchorExt = (anchorDoc?.extractionData as any) || {};
    const anchorInvestors = Array.isArray(anchorExt.anchorInvestors) ? anchorExt.anchorInvestors : [];

    const resultDto = {
      id: ipo.id,
      companyId: ipo.companyId,
      legalName: ipo.company.legalName,
      displayName: ipo.company.displayName,
      cin: ipo.company.cin,
      logoUrl: ipo.company.logoUrl,
      website: ipo.company.website,
      company: {
        legalName: ipo.company.legalName,
        displayName: ipo.company.displayName,
        cin: ipo.company.cin,
        logoUrl: ipo.company.logoUrl,
        website: ipo.company.website,
        industry: ipo.company.industry,
        sector: ipo.company.sector,
        aboutDescription: ipo.company.aboutDescription,
        phone: ipo.company.phone,
        email: ipo.company.email,
        contactPerson: ipo.company.contactPerson,
        financials: ipo.company.financials,
      },
      marketSegment: ipo.marketSegment,
      exchange: ipo.exchange,
      status: ipo.status,
      publicationStatus: ipo.publicationStatus,
      symbol: ipo.symbol,
      issueSize: ipo.issueSize ? Number(ipo.issueSize) : null,
      freshIssueSize: ipo.freshIssueSize ? Number(ipo.freshIssueSize) : null,
      ofsSize: ipo.ofsSize ? Number(ipo.ofsSize) : null,
      issueShareCount: ipo.issueShareCount ? Number(ipo.issueShareCount) : null,
      freshIssueShareCount: ipo.freshIssueShareCount
        ? Number(ipo.freshIssueShareCount)
        : null,
      ofsShareCount: ipo.ofsShareCount ? Number(ipo.ofsShareCount) : null,
      faceValue: ipo.faceValue ? Number(ipo.faceValue) : null,
      priceBandLow: ipo.priceBandLow ? Number(ipo.priceBandLow) : null,
      priceBandHigh: ipo.priceBandHigh ? Number(ipo.priceBandHigh) : null,
      lotSize: ipo.lotSize,
      listingPrice: ipo.listingPrice ? Number(ipo.listingPrice) : null,
      listingGainPct: ipo.listingGainPct ? Number(ipo.listingGainPct) : null,
      profitAmount: ipo.profitAmount ? Number(ipo.profitAmount) : null,
      profitPercentage: ipo.profitPercentage ? Number(ipo.profitPercentage) : null,
      preIpoEps: ipo.preIpoEps ? Number(ipo.preIpoEps) : null,
      postIpoEps: ipo.postIpoEps ? Number(ipo.postIpoEps) : null,
      preIpoPe: ipo.preIpoPe ? Number(ipo.preIpoPe) : null,
      postIpoPe: ipo.postIpoPe ? Number(ipo.postIpoPe) : null,
      preIpoPromoterHolding: ipo.preIpoPromoterHolding ? Number(ipo.preIpoPromoterHolding) : null,
      postIpoPromoterHolding: ipo.postIpoPromoterHolding ? Number(ipo.postIpoPromoterHolding) : null,
      preIpoMarketCap: ipo.preIpoMarketCap ? Number(ipo.preIpoMarketCap) : null,
      postIpoMarketCap: ipo.postIpoMarketCap ? Number(ipo.postIpoMarketCap) : null,
      marketCap: ipo.postIpoMarketCap ? Number(ipo.postIpoMarketCap) : (ipo.preIpoMarketCap ? Number(ipo.preIpoMarketCap) : null),
      openDate: openEvent ? openEvent.eventDate.toISOString().slice(0, 10) : null,
      closeDate: closeEvent ? closeEvent.eventDate.toISOString().slice(0, 10) : null,
      listingDate: listingEvent
        ? listingEvent.eventDate.toISOString().slice(0, 10)
        : null,
      allotmentDate: allotmentEvent
        ? allotmentEvent.eventDate.toISOString().slice(0, 10)
        : null,
      refundDate: refundEvent
        ? refundEvent.eventDate.toISOString().slice(0, 10)
        : null,
      anchorInvestors,
      documents: ipo.documents ?? [],
      allotmentConfig: ipo.allotmentConfig,
      offerCategories: ipo.offerCategories,
      financials: ipo.company.financials,
      participants: ipo.participants,
      gmpObservations: ipo.gmpObservations,
      latestGmp: ipo.gmpObservations?.[0]
        ? {
            gmpAmount: ipo.gmpObservations[0].gmpAmount ? Number(ipo.gmpObservations[0].gmpAmount) : null,
            gmpPercentage: ipo.gmpObservations[0].gmpPercentage ? Number(ipo.gmpObservations[0].gmpPercentage) : null,
            estProfitPerLot: ipo.gmpObservations[0].estProfitPerLot ? Number(ipo.gmpObservations[0].estProfitPerLot) : null,
            observedAt: ipo.gmpObservations[0].observedAt.toISOString(),
          }
        : null,
      currentGmp: ipo.gmpObservations?.[0]
        ? {
            gmpAmount: ipo.gmpObservations[0].gmpAmount ? Number(ipo.gmpObservations[0].gmpAmount) : null,
            gmpPercentage: ipo.gmpObservations[0].gmpPercentage ? Number(ipo.gmpObservations[0].gmpPercentage) : null,
            estProfitPerLot: ipo.gmpObservations[0].estProfitPerLot ? Number(ipo.gmpObservations[0].estProfitPerLot) : null,
            observedAt: ipo.gmpObservations[0].observedAt.toISOString(),
          }
        : null,
      gmpAmount: ipo.gmpObservations?.[0]?.gmpAmount ? Number(ipo.gmpObservations[0].gmpAmount) : null,
      gmpPercentage: ipo.gmpObservations?.[0]?.gmpPercentage ? Number(ipo.gmpObservations[0].gmpPercentage) : null,
      estProfitPerLot: ipo.gmpObservations?.[0]?.estProfitPerLot ? Number(ipo.gmpObservations[0].estProfitPerLot) : null,
      subscriptionObservations: ipo.subscriptionObservations,
      sourceIdentities: ipo.sourceIdentities,
      validation: this.validationService.validateIpo({
        legalName: ipo.company.legalName,
        displayName: ipo.company.displayName,
        cin: ipo.company.cin,
        symbol: ipo.symbol,
        marketSegment: ipo.marketSegment,
        status: ipo.status,
        publicationStatus: ipo.publicationStatus,
        priceBandLow: ipo.priceBandLow ? Number(ipo.priceBandLow) : null,
        priceBandHigh: ipo.priceBandHigh ? Number(ipo.priceBandHigh) : null,
        lotSize: ipo.lotSize,
        issueSize: ipo.issueSize ? Number(ipo.issueSize) : null,
        freshIssueSize: ipo.freshIssueSize ? Number(ipo.freshIssueSize) : null,
        ofsSize: ipo.ofsSize ? Number(ipo.ofsSize) : null,
        issueShareCount: ipo.issueShareCount ? Number(ipo.issueShareCount) : null,
        freshIssueShareCount: ipo.freshIssueShareCount
          ? Number(ipo.freshIssueShareCount)
          : null,
        ofsShareCount: ipo.ofsShareCount ? Number(ipo.ofsShareCount) : null,
        openDate: openEvent ? openEvent.eventDate.toISOString() : null,
        closeDate: closeEvent ? closeEvent.eventDate.toISOString() : null,
        listingDate: listingEvent ? listingEvent.eventDate.toISOString() : null,
        allotmentDate: allotmentEvent ? allotmentEvent.eventDate.toISOString() : null,
      }),
      createdAt: ipo.createdAt,
      updatedAt: ipo.updatedAt,
    };

    const fieldProvenanceMap = this.provenanceResolver.resolveAllFields(
      resultDto,
      provenances as any,
    );

    return {
      ...resultDto,
      fieldProvenanceMap,
      fieldProvenances: provenances,
    };
  }

  /**
   * Searchable Admin list query returning all IPOs (DRAFT, PUBLISHED, ARCHIVED).
   */
  async listIpos(query: AdminIpoQueryDto) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? Math.min(query.limit, 500) : 50;
    const skip = (page - 1) * limit;

    const baseSourceWhere: Prisma.IpoWhereInput = {
      OR: [
        {
          sourceIdentities: {
            some: {
              OR: [
                {
                  source: {
                    code: {
                      in: [
                        'ADMIN',
                        'IPOGURU',
                        'IPOGURU_COMMERCIAL',
                        'IPO_GURU',
                        'IPOGURU_V2',
                        'ipoguru',
                        'admin',
                        'MANUAL',
                        'MANUAL_UPLOAD',
                      ],
                    },
                  },
                },
                {
                  source: {
                    sourceType: SourceType.SECONDARY,
                  },
                },
                {
                  source: {
                    code: {
                      contains: 'guru',
                      mode: 'insensitive' as Prisma.QueryMode,
                    },
                  },
                },
                {
                  source: {
                    code: {
                      contains: 'admin',
                      mode: 'insensitive' as Prisma.QueryMode,
                    },
                  },
                },
              ],
            },
          },
        },
        {
          sourceIdentities: {
            none: {},
          },
        },
      ],
    };

    const where: Prisma.IpoWhereInput = {
      ...baseSourceWhere,
    };

    const trimmedQ = query.q?.trim();
    if (trimmedQ) {
      where.AND = [
        {
          OR: [
            { company: { legalName: { contains: trimmedQ, mode: 'insensitive' } } },
            { company: { displayName: { contains: trimmedQ, mode: 'insensitive' } } },
            { company: { cin: { contains: trimmedQ, mode: 'insensitive' } } },
            { symbol: { contains: trimmedQ, mode: 'insensitive' } },
          ],
        },
      ];
    }

    if (query.status) {
      if (typeof query.status === 'string' && query.status.includes(',')) {
        const statuses = query.status.split(',').map((s) => {
          const trimmed = s.trim();
          return trimmed === 'ALLOTMENT_OUT' ? IpoStatus.ALLOTMENT_COMPLETED : (trimmed as IpoStatus);
        });
        where.status = { in: statuses };
      } else {
        const s = typeof query.status === 'string' ? query.status.trim() : query.status;
        if (s === 'CLOSED') {
          where.status = IpoStatus.CLOSED;
        } else if (s === 'ALLOTMENT_PENDING' || s === 'ALLOTMENT_AWAITED' || s === 'ALLOTMENT_AWAITING') {
          where.status = IpoStatus.ALLOTMENT_PENDING;
        } else if (s === 'LISTED') {
          where.status = { in: [IpoStatus.LISTED, IpoStatus.LISTING_PENDING] };
        } else if (s === 'OPEN') {
          where.status = { in: [IpoStatus.OPEN, IpoStatus.CLOSING_TODAY] };
        } else if (s === 'ALLOTMENT_OUT' || s === 'ALLOTMENT_COMPLETED') {
          where.status = IpoStatus.ALLOTMENT_COMPLETED;
        } else {
          where.status = s as IpoStatus;
        }
      }
    }
    if (query.publicationStatus) where.publicationStatus = query.publicationStatus;
    if (query.marketSegment) where.marketSegment = query.marketSegment;
    if (query.exchange) where.exchange = query.exchange;

    const [matchedIpos, allAdminIpos] = await Promise.all([
      this.prisma.ipo.findMany({
        where,
        include: {
          company: true,
          lifecycleEvents: true,
          allotmentConfig: true,
          gmpObservations: {
            orderBy: { observedAt: 'desc' },
            take: 1,
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.ipo.findMany({
        where: baseSourceWhere,
        select: {
          id: true,
          status: true,
          publicationStatus: true,
        },
      }),
    ]);

    const total = matchedIpos.length;

    // Smart status and lifecycle date sorting
    const sorted = this.sortAdminIpos(matchedIpos, query);
    const paginatedItems = sorted.slice(skip, skip + limit);

    // Compute status and publication tab breakdown counts
    const statusCounts: Record<string, number> = {
      ALL: allAdminIpos.length,
      OPEN: 0,
      UPCOMING: 0,
      CLOSED: 0,
      ALLOTMENT_PENDING: 0,
      ALLOTMENT_COMPLETED: 0,
      LISTED: 0,
      DRAFT: 0,
    };

    const publicationCounts: Record<string, number> = {
      ALL: allAdminIpos.length,
      PUBLISHED: 0,
      DRAFT: 0,
      ARCHIVED: 0,
    };

    for (const ipo of allAdminIpos) {
      if (ipo.status === 'OPEN' || ipo.status === 'CLOSING_TODAY') {
        statusCounts.OPEN = (statusCounts.OPEN || 0) + 1;
      }
      if (ipo.status === 'DRAFT') {
        statusCounts.DRAFT = (statusCounts.DRAFT || 0) + 1;
      }
      if (ipo.status === 'UPCOMING') {
        statusCounts.UPCOMING = (statusCounts.UPCOMING || 0) + 1;
      }
      if (ipo.status === 'CLOSED') {
        statusCounts.CLOSED = (statusCounts.CLOSED || 0) + 1;
      }
      if (ipo.status === 'ALLOTMENT_PENDING') {
        statusCounts.ALLOTMENT_PENDING = (statusCounts.ALLOTMENT_PENDING || 0) + 1;
      }
      if (ipo.status === 'ALLOTMENT_COMPLETED') {
        statusCounts.ALLOTMENT_COMPLETED = (statusCounts.ALLOTMENT_COMPLETED || 0) + 1;
      }
      if (ipo.status === 'LISTED' || ipo.status === 'LISTING_PENDING') {
        statusCounts.LISTED = (statusCounts.LISTED || 0) + 1;
      }

      if (ipo.publicationStatus === 'PUBLISHED') publicationCounts.PUBLISHED = (publicationCounts.PUBLISHED || 0) + 1;
      else if (ipo.publicationStatus === 'DRAFT') publicationCounts.DRAFT = (publicationCounts.DRAFT || 0) + 1;
      else if (ipo.publicationStatus === 'ARCHIVED') publicationCounts.ARCHIVED = (publicationCounts.ARCHIVED || 0) + 1;
    }

    return {
      items: paginatedItems.map((ipo) => {
        const openEv = ipo.lifecycleEvents?.find((e: any) => e.eventType === 'OPEN');
        const closeEv = ipo.lifecycleEvents?.find((e: any) => e.eventType === 'CLOSE');
        const listingEv = ipo.lifecycleEvents?.find((e: any) => e.eventType === 'LISTING');
        const allotmentEv = ipo.lifecycleEvents?.find((e: any) => e.eventType === 'BASIS_OF_ALLOTMENT');
        const effectiveAllotmentDate = allotmentEv
          ? allotmentEv.eventDate.toISOString().slice(0, 10)
          : (ipo.allotmentConfig?.expectedAllotmentDate
              ? (ipo.allotmentConfig.expectedAllotmentDate instanceof Date
                  ? ipo.allotmentConfig.expectedAllotmentDate.toISOString().slice(0, 10)
                  : String(ipo.allotmentConfig.expectedAllotmentDate).slice(0, 10))
              : null);
        const latestGmpObs = ipo.gmpObservations?.[0];
        const latestGmp = latestGmpObs
          ? {
              gmpAmount: latestGmpObs.gmpAmount ? Number(latestGmpObs.gmpAmount) : null,
              gmpPercentage: latestGmpObs.gmpPercentage ? Number(latestGmpObs.gmpPercentage) : null,
              estProfitPerLot: latestGmpObs.estProfitPerLot ? Number(latestGmpObs.estProfitPerLot) : null,
              observedAt: latestGmpObs.observedAt.toISOString(),
            }
          : null;

        return {
          id: ipo.id,
          legalName: ipo.company?.legalName || '',
          displayName: ipo.company?.displayName || ipo.company?.legalName || '',
          logoUrl: ipo.company?.logoUrl || null,
          symbol: ipo.symbol,
          marketSegment: ipo.marketSegment,
          exchange: ipo.exchange,
          status: ipo.status,
          publicationStatus: ipo.publicationStatus,
          priceBandLow: ipo.priceBandLow ? Number(ipo.priceBandLow) : null,
          priceBandHigh: ipo.priceBandHigh ? Number(ipo.priceBandHigh) : null,
          lotSize: ipo.lotSize,
          listingPrice: ipo.listingPrice ? Number(ipo.listingPrice) : null,
          listingGainPct: ipo.listingGainPct ? Number(ipo.listingGainPct) : null,
          profitAmount: ipo.profitAmount ? Number(ipo.profitAmount) : null,
          profitPercentage: ipo.profitPercentage ? Number(ipo.profitPercentage) : null,
          openDate: openEv ? openEv.eventDate.toISOString().slice(0, 10) : null,
          closeDate: closeEv ? closeEv.eventDate.toISOString().slice(0, 10) : null,
          listingDate: listingEv ? listingEv.eventDate.toISOString().slice(0, 10) : null,
          allotmentDate: effectiveAllotmentDate,
          allotment_date: effectiveAllotmentDate,
          latestGmp,
          currentGmp: latestGmp,
          gmpAmount: latestGmpObs?.gmpAmount ? Number(latestGmpObs.gmpAmount) : null,
          gmpPercentage: latestGmpObs?.gmpPercentage ? Number(latestGmpObs.gmpPercentage) : null,
          hasAllotmentConfig: !!ipo.allotmentConfig,
          updatedAt: ipo.updatedAt,
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      counts: {
        statuses: statusCounts,
        publication: publicationCounts,
      },
    };
  }

  private sortAdminIpos(items: any[], query: AdminIpoQueryDto): any[] {
    const extractDate = (ipo: any, eventType: string): Date | null => {
      if (!ipo || !ipo.lifecycleEvents) return null;
      const ev = ipo.lifecycleEvents.find((e: any) => e.eventType === eventType);
      if (!ev || !ev.eventDate) return null;
      return ev.eventDate instanceof Date ? ev.eventDate : new Date(ev.eventDate);
    };

    const extractAllotmentDate = (ipo: any): Date | null => {
      if (ipo?.allotmentResultAvailableAt) {
        return ipo.allotmentResultAvailableAt instanceof Date
          ? ipo.allotmentResultAvailableAt
          : new Date(ipo.allotmentResultAvailableAt);
      }
      return extractDate(ipo, 'BASIS_OF_ALLOTMENT') || extractDate(ipo, 'ALLOTMENT');
    };

    const extractGmpPercentage = (ipo: any): number | null => {
      if (ipo.gmpObservations && ipo.gmpObservations.length > 0) {
        const obs = ipo.gmpObservations[0];
        if (obs.gmpPercentage !== null && obs.gmpPercentage !== undefined) {
          const val = Number(obs.gmpPercentage);
          if (!isNaN(val) && val > 0) return val;
        }
        if (obs.gmpAmount !== null && obs.gmpAmount !== undefined && Number(obs.gmpAmount) > 0) {
          const price = ipo.priceBandHigh ? Number(ipo.priceBandHigh) : (ipo.priceBandLow ? Number(ipo.priceBandLow) : 0);
          if (price > 0) return (Number(obs.gmpAmount) / price) * 100;
        }
      }
      if (ipo.gmpPercentage !== undefined && ipo.gmpPercentage !== null && Number(ipo.gmpPercentage) > 0) {
        return Number(ipo.gmpPercentage);
      }
      if (ipo.gmpAmount !== undefined && ipo.gmpAmount !== null && Number(ipo.gmpAmount) > 0) {
        const price = ipo.priceBandHigh ? Number(ipo.priceBandHigh) : (ipo.priceBandLow ? Number(ipo.priceBandLow) : 0);
        if (price > 0) return (Number(ipo.gmpAmount) / price) * 100;
      }
      return null;
    };

    const sort = query.sort;
    const order = query.order ?? (sort === 'companyName' || sort === 'legalName' || sort === 'openDate' || sort === 'closeDate' ? 'asc' : 'desc');

    if (sort && sort !== 'smart') {
      return [...items].sort((a, b) => {
        let diff = 0;
        if (sort === 'closeDate') {
          const dA = extractDate(a, 'CLOSE');
          const dB = extractDate(b, 'CLOSE');
          if (dA && dB) diff = dA.getTime() - dB.getTime();
          else if (dA) return -1;
          else if (dB) return 1;
        } else if (sort === 'openDate') {
          const dA = extractDate(a, 'OPEN');
          const dB = extractDate(b, 'OPEN');
          if (dA && dB) diff = dA.getTime() - dB.getTime();
          else if (dA) return -1;
          else if (dB) return 1;
        } else if (sort === 'listingDate') {
          const dA = extractDate(a, 'LISTING');
          const dB = extractDate(b, 'LISTING');
          if (dA && dB) diff = dA.getTime() - dB.getTime();
          else if (dA) return -1;
          else if (dB) return 1;
        } else if (sort === 'allotmentDate') {
          const dA = extractAllotmentDate(a);
          const dB = extractAllotmentDate(b);
          if (dA && dB) diff = dA.getTime() - dB.getTime();
          else if (dA) return -1;
          else if (dB) return 1;
        } else if (sort === 'gmp') {
          const gA = extractGmpPercentage(a);
          const gB = extractGmpPercentage(b);
          if (gA !== null && gB !== null) diff = gA - gB;
          else if (gA !== null) return -1;
          else if (gB !== null) return 1;
        } else if (sort === 'companyName' || sort === 'legalName') {
          const nA = (a.company?.displayName || a.company?.legalName || '').toLowerCase();
          const nB = (b.company?.displayName || b.company?.legalName || '').toLowerCase();
          diff = nA.localeCompare(nB);
        } else if (sort === 'issueSize') {
          const sA = a.issueSize ? Number(a.issueSize) : null;
          const sB = b.issueSize ? Number(b.issueSize) : null;
          if (sA !== null && sB !== null) diff = sA - sB;
          else if (sA !== null) return -1;
          else if (sB !== null) return 1;
        } else if (sort === 'updatedAt') {
          diff = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
        } else {
          diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        }

        return order === 'asc' ? diff : -diff;
      });
    }

    // Default Smart status-aware sorting:
    return [...items].sort((a, b) => {
      const getStatusRank = (st: string) => {
        switch (st) {
          case 'CLOSING_TODAY': return 1;
          case 'OPEN': return 2;
          case 'UPCOMING': return 3;
          case 'CLOSED':
          case 'ALLOTMENT_PENDING': return 4;
          case 'ALLOTMENT_COMPLETED': return 5;
          case 'LISTING_PENDING':
          case 'LISTED': return 6;
          default: return 7;
        }
      };

      const rankA = getStatusRank(a.status);
      const rankB = getStatusRank(b.status);

      if (rankA !== rankB) {
        return rankA - rankB;
      }

      if (a.status === 'OPEN' || a.status === 'CLOSING_TODAY') {
        // Closing soon comes on top (ASC closeDate)
        const cA = extractDate(a, 'CLOSE');
        const cB = extractDate(b, 'CLOSE');
        if (cA && cB) {
          const diff = cA.getTime() - cB.getTime();
          if (diff !== 0) return diff;
        } else if (cA) return -1;
        else if (cB) return 1;

        const oA = extractDate(a, 'OPEN');
        const oB = extractDate(b, 'OPEN');
        if (oA && oB) {
          const diff = oA.getTime() - oB.getTime();
          if (diff !== 0) return diff;
        }
      } else if (a.status === 'UPCOMING') {
        // Opening / closing soon comes on top (ASC openDate, then ASC closeDate)
        const oA = extractDate(a, 'OPEN');
        const oB = extractDate(b, 'OPEN');
        if (oA && oB) {
          const diff = oA.getTime() - oB.getTime();
          if (diff !== 0) return diff;
        } else if (oA) return -1;
        else if (oB) return 1;

        const cA = extractDate(a, 'CLOSE');
        const cB = extractDate(b, 'CLOSE');
        if (cA && cB) {
          const diff = cA.getTime() - cB.getTime();
          if (diff !== 0) return diff;
        }
      } else if (a.status === 'CLOSED' || a.status === 'ALLOTMENT_PENDING') {
        // Closed recently comes on top (DESC closeDate)
        const cA = extractDate(a, 'CLOSE');
        const cB = extractDate(b, 'CLOSE');
        if (cA && cB) {
          const diff = cB.getTime() - cA.getTime();
          if (diff !== 0) return diff;
        } else if (cA) return -1;
        else if (cB) return 1;
      } else if (a.status === 'ALLOTMENT_COMPLETED') {
        // Allotment out recently comes on top (DESC allotmentDate)
        const alA = extractAllotmentDate(a);
        const alB = extractAllotmentDate(b);
        if (alA && alB) {
          const diff = alB.getTime() - alA.getTime();
          if (diff !== 0) return diff;
        } else if (alA) return -1;
        else if (alB) return 1;

        const cA = extractDate(a, 'CLOSE');
        const cB = extractDate(b, 'CLOSE');
        if (cA && cB) {
          const diff = cB.getTime() - cA.getTime();
          if (diff !== 0) return diff;
        }
      } else if (a.status === 'LISTED' || a.status === 'LISTING_PENDING') {
        // Listed recently comes on top (DESC listingDate)
        const lA = extractDate(a, 'LISTING');
        const lB = extractDate(b, 'LISTING');
        if (lA && lB) {
          const diff = lB.getTime() - lA.getTime();
          if (diff !== 0) return diff;
        } else if (lA) return -1;
        else if (lB) return 1;
      }

      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }

  /**
   * Validates and publishes an IPO.
   */
  async publishIpo(id: string) {
    const detail = await this.getIpoDetail(id);

    if (!detail.validation.isValid) {
      throw new BadRequestException({
        message: 'Cannot publish IPO due to validation errors.',
        errors: detail.validation.errors,
      });
    }

    const updateData: Prisma.IpoUpdateInput = {
      publicationStatus: PublicationStatus.PUBLISHED,
    };
    if (detail.status === IpoStatus.DRAFT) {
      const derivedStatus = deriveIpoStatus({
        currentStatus: detail.status,
        openDate: detail.openDate,
        closeDate: detail.closeDate,
        allowOverride: false,
      });
      if (derivedStatus !== IpoStatus.DRAFT) {
        updateData.status = derivedStatus;
      }
    }

    const updated = await this.prisma.ipo.update({
      where: { id },
      data: updateData,
    });

    await this.ensureAdminSourceIdentity(id, updated.symbol);

    this.ipoSyncVersion?.bumpVersion({
      ipoId: id,
      status: updated.status,
      reason: 'admin:publish-ipo',
    });

    return {
      id: updated.id,
      publicationStatus: updated.publicationStatus,
      message: 'IPO published successfully.',
    };
  }

  /**
   * Sets publication status to DRAFT.
   */
  async unpublishIpo(id: string) {
    const updated = await this.prisma.ipo.update({
      where: { id },
      data: { publicationStatus: PublicationStatus.DRAFT },
    });

    await this.ensureAdminSourceIdentity(id, updated.symbol);

    this.ipoSyncVersion?.bumpVersion({
      ipoId: id,
      status: updated.status,
      reason: 'admin:unpublish-ipo',
    });

    return {
      id: updated.id,
      publicationStatus: updated.publicationStatus,
      message: 'IPO unpublished (reverted to DRAFT).',
    };
  }

  /**
   * Sets publication status to ARCHIVED.
   */
  async archiveIpo(id: string) {
    const updated = await this.prisma.ipo.update({
      where: { id },
      data: { publicationStatus: PublicationStatus.ARCHIVED },
    });

    await this.ensureAdminSourceIdentity(id, updated.symbol);

    this.ipoSyncVersion?.bumpVersion({
      ipoId: id,
      status: updated.status,
      reason: 'admin:archive-ipo',
    });

    return {
      id: updated.id,
      publicationStatus: updated.publicationStatus,
      message: 'IPO archived.',
    };
  }

  /**
   * Bulk update Lifecycle Status for multiple IPOs.
   */
  async bulkUpdateStatus(ids: string[], status: IpoStatus) {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new BadRequestException('At least one IPO ID must be provided.');
    }
    if (!status || !Object.values(IpoStatus).includes(status)) {
      throw new BadRequestException(`Invalid lifecycle status: ${status}`);
    }

    let existingStatuses: Array<{ id: string; status: IpoStatus }> = [];
    if (typeof this.prisma.ipo?.findMany === 'function') {
      try {
        existingStatuses = await this.prisma.ipo.findMany({
          where: { id: { in: ids } },
          select: { id: true, status: true },
        });
      } catch {
        // Ignore if mocked prisma lacks findMany during unit tests
      }
    }

    const isPreAllotmentStatus =
      status === IpoStatus.UPCOMING ||
      status === IpoStatus.OPEN ||
      status === IpoStatus.CLOSING_TODAY ||
      status === IpoStatus.CLOSED ||
      status === IpoStatus.ALLOTMENT_PENDING;

    const updated = await this.prisma.ipo.updateMany({
      where: { id: { in: ids } },
      data: {
        status,
        ...(isPreAllotmentStatus ? { allotmentResultAvailableAt: null } : {}),
      },
    });

    if (status === IpoStatus.ALLOTMENT_COMPLETED) {
      await this.prisma.ipo.updateMany({
        where: { id: { in: ids }, allotmentResultAvailableAt: null },
        data: { allotmentResultAvailableAt: new Date() },
      });
    }

    for (const prev of existingStatuses) {
      if (prev.status !== status) {
        await recordStatusChangeAudit(this.prisma, {
          ipoId: prev.id,
          fromStatus: prev.status,
          toStatus: status,
          sourceCode: 'ADMIN',
          sourceReference: 'admin:bulk-update-status',
        });
      }
    }

    for (const id of ids) {
      try {
        await this.ensureAdminSourceIdentity(id);
      } catch {}
    }

    this.ipoSyncVersion?.bumpVersion({
      status,
      reason: 'admin:bulk-update-status',
    });

    return {
      count: updated.count,
      status,
      message: `Successfully updated lifecycle status to ${status} for ${updated.count} IPO(s).`,
    };
  }

  /**
   * Bulk publish multiple IPOs (validates each IPO first).
   */
  async bulkPublish(ids: string[]) {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new BadRequestException('At least one IPO ID must be provided.');
    }

    const publishedIds: string[] = [];
    const failed: Array<{ id: string; reason: string }> = [];

    for (const id of ids) {
      try {
        const detail = await this.getIpoDetail(id);
        if (!detail.validation.isValid) {
          failed.push({
            id,
            reason: detail.validation.errors.join(', ') || 'Validation failed',
          });
          continue;
        }

        const updateData: Prisma.IpoUpdateInput = {
          publicationStatus: PublicationStatus.PUBLISHED,
        };
        if (detail.status === IpoStatus.DRAFT) {
          const derivedStatus = deriveIpoStatus({
            currentStatus: detail.status,
            openDate: detail.openDate,
            closeDate: detail.closeDate,
            allowOverride: false,
          });
          if (derivedStatus !== IpoStatus.DRAFT) {
            updateData.status = derivedStatus;
          }
        }

        const updated = await this.prisma.ipo.update({
          where: { id },
          data: updateData,
        });
        await this.ensureAdminSourceIdentity(id, updated.symbol);
        publishedIds.push(id);
      } catch (err: any) {
        failed.push({
          id,
          reason: err.message || 'Failed to publish IPO',
        });
      }
    }

    if (publishedIds.length > 0) {
      this.ipoSyncVersion?.bumpVersion({ reason: 'admin:bulk-publish' });
    }

    return {
      count: publishedIds.length,
      publishedIds,
      failedCount: failed.length,
      failed,
      message: `Published ${publishedIds.length} IPO(s).${failed.length > 0 ? ` ${failed.length} IPO(s) failed validation.` : ''}`,
    };
  }

  /**
   * Bulk unpublish multiple IPOs (sets publicationStatus to DRAFT).
   */
  async bulkUnpublish(ids: string[]) {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new BadRequestException('At least one IPO ID must be provided.');
    }

    const updated = await this.prisma.ipo.updateMany({
      where: { id: { in: ids } },
      data: { publicationStatus: PublicationStatus.DRAFT },
    });

    for (const id of ids) {
      try {
        await this.ensureAdminSourceIdentity(id);
      } catch {}
    }

    this.ipoSyncVersion?.bumpVersion({ reason: 'admin:bulk-unpublish' });

    return {
      count: updated.count,
      message: `Successfully unpublished ${updated.count} IPO(s) (reverted to DRAFT).`,
    };
  }

  /**
   * Bulk archive multiple IPOs (sets publicationStatus to ARCHIVED).
   */
  async bulkArchive(ids: string[]) {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new BadRequestException('At least one IPO ID must be provided.');
    }

    const updated = await this.prisma.ipo.updateMany({
      where: { id: { in: ids } },
      data: { publicationStatus: PublicationStatus.ARCHIVED },
    });

    for (const id of ids) {
      try {
        await this.ensureAdminSourceIdentity(id);
      } catch {}
    }

    this.ipoSyncVersion?.bumpVersion({ reason: 'admin:bulk-archive' });

    return {
      count: updated.count,
      message: `Successfully archived ${updated.count} IPO(s).`,
    };
  }

  /**
   * Bulk delete multiple IPOs with cascading child cleanup.
   */
  async bulkDelete(ids: string[]) {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new BadRequestException('At least one IPO ID must be provided.');
    }

    const deletedIds: string[] = [];
    const failed: Array<{ id: string; reason: string }> = [];

    for (const id of ids) {
      try {
        await this.deleteIpo(id);
        deletedIds.push(id);
      } catch (err: any) {
        failed.push({
          id,
          reason: err.message || 'Failed to delete IPO',
        });
      }
    }

    return {
      count: deletedIds.length,
      deletedIds,
      failedCount: failed.length,
      failed,
      message: `Successfully deleted ${deletedIds.length} IPO(s).${failed.length > 0 ? ` ${failed.length} failed.` : ''}`,
    };
  }

  /**
   * Configures or updates registrar allotment checking settings for a published IPO.
   */
  async configureAllotment(ipoId: string, dto: ConfigureAllotmentDto) {
    const ipo = await this.prisma.ipo.findUnique({ where: { id: ipoId } });
    if (!ipo) {
      throw new NotFoundException(`IPO with ID '${ipoId}' not found`);
    }

    const rawRegistrar = dto.registrar || dto.registrarCode || '';
    const registrarVal = rawRegistrar.toLowerCase().trim();
    if (!registrarVal) {
      throw new BadRequestException('Registrar (registrar or registrarCode) is required');
    }

    const expectedDate = dto.expectedAllotmentDate
      ? new Date(dto.expectedAllotmentDate)
      : null;

    const config = await this.prisma.ipoAllotmentConfig.upsert({
      where: { ipoId },
      update: {
        registrar: registrarVal,
        registrarIpoCode: dto.registrarIpoCode?.trim() || null,
        allotmentSourceUrl: dto.allotmentSourceUrl?.trim() || null,
        expectedAllotmentDate: expectedDate,
        enabled: dto.enabled !== undefined ? dto.enabled : true,
      },
      create: {
        ipoId,
        registrar: registrarVal,
        registrarIpoCode: dto.registrarIpoCode?.trim() || null,
        allotmentSourceUrl: dto.allotmentSourceUrl?.trim() || null,
        expectedAllotmentDate: expectedDate,
        enabled: dto.enabled !== undefined ? dto.enabled : true,
      },
    });

    this.ipoSyncVersion?.bumpVersion({
      ipoId,
      reason: 'admin:configure-allotment',
    });

    return config;
  }

  private async updateLifecycleEvents(
    ipoId: string,
    dates: { openDate?: string; closeDate?: string; listingDate?: string; allotmentDate?: string; refundDate?: string },
  ) {
    const updates: Array<{ eventType: 'OPEN' | 'CLOSE' | 'LISTING' | 'BASIS_OF_ALLOTMENT' | 'REFUND_INITIATION'; dateStr?: string }> = [
      { eventType: 'OPEN', dateStr: dates.openDate },
      { eventType: 'CLOSE', dateStr: dates.closeDate },
      { eventType: 'LISTING', dateStr: dates.listingDate },
      { eventType: 'BASIS_OF_ALLOTMENT', dateStr: dates.allotmentDate },
      { eventType: 'REFUND_INITIATION', dateStr: dates.refundDate },
    ];

    for (const item of updates) {
      if (item.dateStr === undefined) continue;

      if (item.dateStr === null || item.dateStr === '') {
        await this.prisma.ipoLifecycleEvent.deleteMany({
          where: { ipoId, eventType: item.eventType },
        });
      } else {
        const d = new Date(item.dateStr);
        await this.prisma.ipoLifecycleEvent.upsert({
          where: { ipoId_eventType: { ipoId, eventType: item.eventType } },
          update: { eventDate: d },
          create: { ipoId, eventType: item.eventType, eventDate: d },
        });
      }
    }
  }

  private async saveOfferCategories(ipoId: string, categories: any[]) {
    if (!Array.isArray(categories)) return;

    // Deduplicate categories by normalized category enum
    const deduplicatedMap = new Map<string, any>();
    for (const cat of categories) {
      if (!cat || !cat.category) continue;
      const key = String(cat.category).trim().toUpperCase();
      const existing = deduplicatedMap.get(key);
      if (!existing) {
        deduplicatedMap.set(key, { ...cat, category: cat.category });
      } else {
        deduplicatedMap.set(key, { ...existing, ...cat });
      }
    }

    const deduplicatedList = Array.from(deduplicatedMap.values());
    await this.prisma.$transaction(async (tx) => {
      await tx.ipoOfferCategory.deleteMany({ where: { ipoId } });
      for (const cat of deduplicatedList) {
        await tx.ipoOfferCategory.create({
          data: {
            ipoId,
            category: cat.category,
            allocationPct: cat.allocationPct !== undefined && cat.allocationPct !== null ? new Prisma.Decimal(cat.allocationPct) : null,
            minLots: cat.minLots || null,
            maxLots: cat.maxLots || null,
            minShares: cat.minShares || null,
            maxShares: cat.maxShares || null,
            minAmount: cat.minAmount !== undefined && cat.minAmount !== null ? new Prisma.Decimal(cat.minAmount) : null,
            maxAmount: cat.maxAmount !== undefined && cat.maxAmount !== null ? new Prisma.Decimal(cat.maxAmount) : null,
            isUpiEligible: cat.isUpiEligible !== undefined ? !!cat.isUpiEligible : true,
          },
        });
      }
    });
  }

  private readonly FINANCIAL_METRIC_FIELDS = [
    'totalAssets',
    'totalRevenue',
    'pat',
    'ebitda',
    'netWorth',
    'roePercentage',
    'rocePercentage',
    'eps',
    'patMarginPercent',
    'ebitdaMarginPercent',
  ] as const;

  private async saveFinancials(companyId: string, financials: any[]) {
    if (!Array.isArray(financials)) return;

    // Deduplicate by normalized (fiscalPeriod, periodType) to respect @@unique([companyId, fiscalPeriod, periodType])
    const deduplicatedMap = new Map<string, any>();
    for (const fin of financials) {
      if (!fin || typeof fin !== 'object') continue;

      const rawPeriod = fin.fiscalPeriod ? String(fin.fiscalPeriod).trim() : '';
      const hasAnyMetric = this.FINANCIAL_METRIC_FIELDS.some((field) => {
        const val = fin[field];
        return val !== undefined && val !== null && val !== '' && !Number.isNaN(Number(val));
      });

      if (!rawPeriod) {
        if (hasAnyMetric) {
          throw new BadRequestException('Fiscal period is required for all financial records containing data');
        }
        // Completely empty row without period or metrics is safely ignored
        continue;
      }

      const periodType = (fin.periodType ? String(fin.periodType).trim() : 'ANNUAL').toUpperCase();
      const key = `${rawPeriod.toUpperCase()}_${periodType}`;

      const existingFin = deduplicatedMap.get(key);
      if (!existingFin) {
        deduplicatedMap.set(key, {
          ...fin,
          fiscalPeriod: rawPeriod,
          periodType,
        });
      } else {
        // Deterministic conflict resolution: merge fields, log warning on conflicting non-null metrics, taking latest
        const merged = { ...existingFin, fiscalPeriod: rawPeriod, periodType };
        for (const field of this.FINANCIAL_METRIC_FIELDS) {
          const incomingVal = fin[field];
          const prevVal = existingFin[field];
          if (incomingVal !== undefined && incomingVal !== null) {
            if (prevVal !== undefined && prevVal !== null && prevVal !== incomingVal && String(prevVal) !== String(incomingVal)) {
              this.logger.warn(
                `Conflicting financial metrics for company ${companyId} period ${key}.${field}: earlier='${prevVal}', incoming='${incomingVal}'. Deterministic policy: using latest non-null value '${incomingVal}'.`
              );
            }
            merged[field] = incomingVal;
          }
        }
        deduplicatedMap.set(key, merged);
      }
    }

    const deduplicatedList = Array.from(deduplicatedMap.values());

    await this.prisma.$transaction(async (tx) => {
      // Retrieve existing valid database records to preserve non-null values for fields omitted in incoming update
      const existingDbRecords = await tx.companyFinancial.findMany({
        where: { companyId },
      });

      for (const fin of deduplicatedList) {
        const existingDb = existingDbRecords.find(
          (dbRec) =>
            dbRec.fiscalPeriod.trim().toUpperCase() === fin.fiscalPeriod.toUpperCase() &&
            (dbRec.periodType || 'ANNUAL').trim().toUpperCase() === fin.periodType,
        );

        if (existingDb) {
          for (const field of this.FINANCIAL_METRIC_FIELDS) {
            // If incoming did not specify this metric (undefined), preserve existing valid DB value
            if (fin[field] === undefined && (existingDb as any)[field] !== null && (existingDb as any)[field] !== undefined) {
              fin[field] = (existingDb as any)[field];
            }
          }
        }
      }

      await tx.companyFinancial.deleteMany({ where: { companyId } });
      for (const fin of deduplicatedList) {
        await tx.companyFinancial.create({
          data: {
            companyId,
            fiscalPeriod: fin.fiscalPeriod,
            periodType: fin.periodType,
            totalAssets: fin.totalAssets !== undefined && fin.totalAssets !== null ? new Prisma.Decimal(fin.totalAssets) : null,
            totalRevenue: fin.totalRevenue !== undefined && fin.totalRevenue !== null ? new Prisma.Decimal(fin.totalRevenue) : null,
            pat: fin.pat !== undefined && fin.pat !== null ? new Prisma.Decimal(fin.pat) : null,
            ebitda: fin.ebitda !== undefined && fin.ebitda !== null ? new Prisma.Decimal(fin.ebitda) : null,
            netWorth: fin.netWorth !== undefined && fin.netWorth !== null ? new Prisma.Decimal(fin.netWorth) : null,
            roePercentage: fin.roePercentage !== undefined && fin.roePercentage !== null ? new Prisma.Decimal(fin.roePercentage) : null,
            rocePercentage: fin.rocePercentage !== undefined && fin.rocePercentage !== null ? new Prisma.Decimal(fin.rocePercentage) : null,
            eps: fin.eps !== undefined && fin.eps !== null ? new Prisma.Decimal(fin.eps) : null,
            patMarginPercent: fin.patMarginPercent !== undefined && fin.patMarginPercent !== null ? new Prisma.Decimal(fin.patMarginPercent) : null,
            ebitdaMarginPercent: fin.ebitdaMarginPercent !== undefined && fin.ebitdaMarginPercent !== null ? new Prisma.Decimal(fin.ebitdaMarginPercent) : null,
          },
        });
      }
    });
  }

  private async saveParticipants(ipoId: string, participants: any[]) {
    await this.prisma.ipoParticipant.deleteMany({ where: { ipoId } });
    for (const part of participants) {
      if (!part.name || !part.role) continue;
      await this.prisma.ipoParticipant.create({
        data: {
          ipoId,
          role: part.role,
          name: part.name.trim(),
          phone: part.phone?.trim() || null,
          email: part.email?.trim() || null,
          website: part.website?.trim() || null,
          displayOrder: part.displayOrder || 0,
        },
      });
    }
  }

  private async saveGmpObservation(ipoId: string, gmp: any, sourceId: string) {
    if (gmp.gmpAmount === undefined || gmp.gmpAmount === null) return;
    await this.prisma.gmpObservation.create({
      data: {
        ipoId,
        gmpAmount: new Prisma.Decimal(gmp.gmpAmount),
        gmpPercentage: gmp.gmpPercentage !== undefined && gmp.gmpPercentage !== null ? new Prisma.Decimal(gmp.gmpPercentage) : null,
        estProfitPerLot: gmp.estProfitPerLot !== undefined && gmp.estProfitPerLot !== null ? new Prisma.Decimal(gmp.estProfitPerLot) : null,
        sourceId,
        observedAt: gmp.observedAt ? new Date(gmp.observedAt) : new Date(),
      },
    });
  }

  private async saveSubscriptionObservations(ipoId: string, subscriptions: any[], sourceId: string) {
    const obsDate = new Date();
    for (const sub of subscriptions) {
      if (!sub.category || sub.subscriptionMultiple === undefined || sub.subscriptionMultiple === null) continue;
      await this.prisma.subscriptionObservation.create({
        data: {
          ipoId,
          category: sub.category,
          subscriptionMultiple: new Prisma.Decimal(sub.subscriptionMultiple),
          sharesBid: sub.sharesBid !== undefined && sub.sharesBid !== null ? new Prisma.Decimal(sub.sharesBid) : null,
          sharesOffered: sub.sharesOffered !== undefined && sub.sharesOffered !== null ? new Prisma.Decimal(sub.sharesOffered) : null,
          sourceId,
          observedAt: sub.observedAt ? new Date(sub.observedAt) : obsDate,
        },
      });
    }
  }

  private async recordFieldProvenance(
    ipoId: string,
    companyId: string,
    dto: Record<string, any>,
    sourceId: string,
    reference: string,
    filledFields?: string[],
  ) {
    const now = new Date();
    const records: Array<{
      entityType: 'IPO' | 'COMPANY';
      entityId: string;
      fieldName: string;
      value: string;
    }> = [];

    const norm = this.normalizeIncomingAddOnlyItem(dto);

    // Company fields
    const legalNameVal = dto.legalName || norm.legalName;
    if (legalNameVal)
      records.push({ entityType: 'COMPANY', entityId: companyId, fieldName: 'company.legal_name', value: String(legalNameVal) });
    const displayNameVal = dto.displayName || norm.displayName;
    if (displayNameVal)
      records.push({ entityType: 'COMPANY', entityId: companyId, fieldName: 'company.display_name', value: String(displayNameVal) });
    const cinVal = dto.cin || norm.cin;
    if (cinVal)
      records.push({ entityType: 'COMPANY', entityId: companyId, fieldName: 'company.cin', value: String(cinVal) });
    const industryVal = dto.industry || norm.rawCompany?.industry;
    if (industryVal)
      records.push({ entityType: 'COMPANY', entityId: companyId, fieldName: 'company.industry', value: String(industryVal) });
    const sectorVal = dto.sector || norm.rawCompany?.sector;
    if (sectorVal)
      records.push({ entityType: 'COMPANY', entityId: companyId, fieldName: 'company.sector', value: String(sectorVal) });
    const aboutVal = dto.aboutDescription || norm.rawCompany?.aboutDescription || norm.rawIpo?.company?.aboutDescription;
    if (aboutVal)
      records.push({ entityType: 'COMPANY', entityId: companyId, fieldName: 'company.about_description', value: String(aboutVal) });
    const websiteVal = dto.website || norm.rawCompany?.website || norm.rawIpo?.company?.website;
    if (websiteVal)
      records.push({ entityType: 'COMPANY', entityId: companyId, fieldName: 'company.website', value: String(websiteVal) });
    const phoneVal = dto.phone || norm.rawCompany?.phone || norm.rawIpo?.company?.phone;
    if (phoneVal)
      records.push({ entityType: 'COMPANY', entityId: companyId, fieldName: 'company.phone', value: String(phoneVal) });
    const emailVal = dto.email || norm.rawCompany?.email || norm.rawIpo?.company?.email;
    if (emailVal)
      records.push({ entityType: 'COMPANY', entityId: companyId, fieldName: 'company.email', value: String(emailVal) });
    const contactVal = dto.contactPerson || norm.rawCompany?.contactPerson || norm.rawIpo?.company?.contactPerson;
    if (contactVal)
      records.push({ entityType: 'COMPANY', entityId: companyId, fieldName: 'company.contact_person', value: String(contactVal) });
    const logoVal = dto.logoUrl || norm.rawCompany?.logoUrl || norm.rawIpo?.company?.logoUrl;
    if (logoVal)
      records.push({ entityType: 'COMPANY', entityId: companyId, fieldName: 'company.logo_url', value: String(logoVal) });

    // IPO fields
    const mktSegVal = dto.marketSegment || norm.marketSegment;
    if (mktSegVal)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'market_segment', value: String(mktSegVal) });
    const exchVal = dto.exchange || norm.exchange;
    if (exchVal)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'exchange', value: String(exchVal) });
    const statusVal = dto.status || norm.rawCanonical?.lifecycleStatus || norm.rawIpo?.status;
    if (statusVal)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'status', value: String(statusVal) });
    const pubStatusVal = dto.publicationStatus || norm.publicationStatus;
    if (pubStatusVal)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'publication_status', value: String(pubStatusVal) });
    const symbolVal = dto.symbol || norm.symbol;
    if (symbolVal)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'symbol', value: String(symbolVal) });
    const isinVal = dto.isin || norm.isin;
    if (isinVal)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'isin', value: String(isinVal) });

    const priceBandLowVal = dto.priceBandLow ?? norm.rawCanonical?.priceBandLow ?? norm.rawIpo?.priceBandLow ?? norm.rawIpo?.floorPrice;
    if (priceBandLowVal !== undefined && priceBandLowVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'price_band_low', value: String(priceBandLowVal) });
    const priceBandHighVal = dto.priceBandHigh ?? norm.rawCanonical?.priceBandHigh ?? norm.rawIpo?.priceBandHigh ?? norm.rawIpo?.capPrice;
    if (priceBandHighVal !== undefined && priceBandHighVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'price_band_high', value: String(priceBandHighVal) });
    const lotSizeVal = dto.lotSize ?? norm.rawCanonical?.lotSize ?? norm.rawIpo?.lotSize ?? norm.rawIpo?.marketLot;
    if (lotSizeVal !== undefined && lotSizeVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'lot_size', value: String(lotSizeVal) });
    const faceValueVal = dto.faceValue ?? norm.rawCanonical?.faceValue ?? norm.rawIpo?.faceValue;
    if (faceValueVal !== undefined && faceValueVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'face_value', value: String(faceValueVal) });
    const issueSizeVal = dto.issueSize ?? norm.rawCanonical?.totalIssueSize ?? norm.rawCanonical?.issueSize ?? norm.rawIpo?.totalIssueSize ?? norm.rawIpo?.issueSize ?? dto.totalIssueSize;
    if (issueSizeVal !== undefined && issueSizeVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'issue_size', value: String(issueSizeVal) });
    const freshIssueSizeVal = dto.freshIssueSize ?? norm.rawCanonical?.freshIssueSize ?? norm.rawIpo?.freshIssueSize;
    if (freshIssueSizeVal !== undefined && freshIssueSizeVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'fresh_issue_size', value: String(freshIssueSizeVal) });
    const ofsSizeVal = dto.ofsSize ?? norm.rawCanonical?.offerForSaleSize ?? norm.rawCanonical?.ofsSize ?? norm.rawIpo?.offerForSaleSize ?? norm.rawIpo?.ofsSize ?? dto.offerForSaleSize;
    if (ofsSizeVal !== undefined && ofsSizeVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'ofs_size', value: String(ofsSizeVal) });
    const issueShareCountVal = dto.issueShareCount ?? norm.rawCanonical?.totalShares ?? norm.rawCanonical?.issueShareCount;
    if (issueShareCountVal !== undefined && issueShareCountVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'issue_share_count', value: String(issueShareCountVal) });
    const freshIssueShareCountVal = dto.freshIssueShareCount ?? norm.rawCanonical?.freshIssueShareCount;
    if (freshIssueShareCountVal !== undefined && freshIssueShareCountVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'fresh_issue_share_count', value: String(freshIssueShareCountVal) });
    const ofsShareCountVal = dto.ofsShareCount ?? norm.rawCanonical?.ofsShareCount;
    if (ofsShareCountVal !== undefined && ofsShareCountVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'ofs_share_count', value: String(ofsShareCountVal) });
    const listingPriceVal = dto.listingPrice ?? norm.rawCanonical?.listingPrice;
    if (listingPriceVal !== undefined && listingPriceVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'listing_price', value: String(listingPriceVal) });
    const listingGainPctVal = dto.listingGainPct ?? norm.rawCanonical?.listingGainPct;
    if (listingGainPctVal !== undefined && listingGainPctVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'listing_gain_pct', value: String(listingGainPctVal) });
    const profitAmountVal = dto.profitAmount ?? norm.rawIpo?.profitAmount;
    if (profitAmountVal !== undefined && profitAmountVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'profit_amount', value: String(profitAmountVal) });
    const profitPercentageVal = dto.profitPercentage ?? norm.rawIpo?.profitPercentage;
    if (profitPercentageVal !== undefined && profitPercentageVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'profit_percentage', value: String(profitPercentageVal) });

    const preIpoEpsVal = dto.preIpoEps ?? norm.rawValuation?.preIpoEps;
    if (preIpoEpsVal !== undefined && preIpoEpsVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'pre_ipo_eps', value: String(preIpoEpsVal) });
    const postIpoEpsVal = dto.postIpoEps ?? norm.rawValuation?.postIpoEps;
    if (postIpoEpsVal !== undefined && postIpoEpsVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'post_ipo_eps', value: String(postIpoEpsVal) });
    const preIpoPeVal = dto.preIpoPe ?? norm.rawValuation?.preIpoPe;
    if (preIpoPeVal !== undefined && preIpoPeVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'pre_ipo_pe', value: String(preIpoPeVal) });
    const postIpoPeVal = dto.postIpoPe ?? norm.rawValuation?.postIpoPe;
    if (postIpoPeVal !== undefined && postIpoPeVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'post_ipo_pe', value: String(postIpoPeVal) });
    const preIpoPromoterHoldingVal = dto.preIpoPromoterHolding ?? norm.rawValuation?.preIpoPromoterHolding;
    if (preIpoPromoterHoldingVal !== undefined && preIpoPromoterHoldingVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'pre_ipo_promoter_holding', value: String(preIpoPromoterHoldingVal) });
    const postIpoPromoterHoldingVal = dto.postIpoPromoterHolding ?? norm.rawValuation?.postIpoPromoterHolding;
    if (postIpoPromoterHoldingVal !== undefined && postIpoPromoterHoldingVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'post_ipo_promoter_holding', value: String(postIpoPromoterHoldingVal) });
    const preIpoMarketCapVal = dto.preIpoMarketCap ?? norm.rawValuation?.preIpoMarketCap;
    if (preIpoMarketCapVal !== undefined && preIpoMarketCapVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'pre_ipo_market_cap', value: String(preIpoMarketCapVal) });
    const postIpoMarketCapVal = dto.postIpoMarketCap ?? norm.rawValuation?.postIpoMarketCap;
    if (postIpoMarketCapVal !== undefined && postIpoMarketCapVal !== null)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'post_ipo_market_cap', value: String(postIpoMarketCapVal) });

    const openDateVal = dto.openDate || norm.rawTimeline?.openDate || norm.rawTimeline?.issueOpenDate;
    if (openDateVal)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'open_date', value: String(openDateVal) });
    const closeDateVal = dto.closeDate || norm.rawTimeline?.closeDate || norm.rawTimeline?.issueCloseDate;
    if (closeDateVal)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'close_date', value: String(closeDateVal) });
    const allotmentDateVal = dto.allotmentDate || norm.rawTimeline?.allotmentDate || norm.rawTimeline?.basisOfAllotmentDate;
    if (allotmentDateVal)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'allotment_date', value: String(allotmentDateVal) });
    const refundProv =
      dto.refundDate ||
      dto.refundInitiationDate ||
      norm.rawTimeline?.refundInitiationDate ||
      norm.rawTimeline?.refundDate;
    if (refundProv)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'refund_date', value: String(refundProv) });
    const listingDateVal = dto.listingDate || norm.rawTimeline?.listingDate;
    if (listingDateVal)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'listing_date', value: String(listingDateVal) });
    const regNameProv =
      dto.registrarName ||
      norm.rawParticipants?.registrarName ||
      norm.rawParticipants?.name;
    if (regNameProv)
      records.push({ entityType: 'IPO', entityId: ipoId, fieldName: 'registrar_name', value: String(regNameProv) });

    let finalRecords = records;
    if (filledFields && Array.isArray(filledFields) && filledFields.length > 0) {
      const allowedSet = new Set<string>();
      for (const f of filledFields) {
        const lower = f.toLowerCase();
        allowedSet.add(f);
        allowedSet.add(lower);
        if (lower.includes('freshissuesize')) allowedSet.add('fresh_issue_size');
        if (lower.includes('ofssize')) allowedSet.add('ofs_size');
        if (lower.includes('issuesize')) allowedSet.add('issue_size');
        if (lower.includes('refund')) allowedSet.add('refund_date');
        if (lower.includes('open')) allowedSet.add('open_date');
        if (lower.includes('close')) allowedSet.add('close_date');
        if (lower.includes('allotment')) allowedSet.add('allotment_date');
        if (lower.includes('listingdate') || lower.includes('lifecycle.listing')) allowedSet.add('listing_date');
        if (lower.includes('pricebandlow')) allowedSet.add('price_band_low');
        if (lower.includes('pricebandhigh')) allowedSet.add('price_band_high');
        if (lower.includes('lotsize')) allowedSet.add('lot_size');
        if (lower.includes('facevalue')) allowedSet.add('face_value');
        if (lower.includes('registrar')) allowedSet.add('registrar_name');
        if (lower.startsWith('company.')) {
          allowedSet.add(lower);
          allowedSet.add(lower.replace('.', '_'));
          allowedSet.add(lower.replace('company.', ''));
        }
      }
      finalRecords = records.filter(
        (r) => allowedSet.has(r.fieldName) || allowedSet.has(r.fieldName.toLowerCase()),
      );
    }

    for (const r of finalRecords) {
      await this.prisma.fieldProvenance.create({
        data: {
          entityType: r.entityType,
          entityId: r.entityId,
          fieldName: r.fieldName,
          value: r.value,
          sourceId,
          sourceReference: reference,
          retrievedAt: now,
          confidence: new Prisma.Decimal(1.0),
        },
      });
    }
  }

  /**
   * Delete an IPO permanently with full transactional cascading and orphan company cleanup.
   */
  async deleteIpo(id: string) {
    const existing = await this.prisma.ipo.findUnique({
      where: { id },
      include: { company: true },
    });
    if (!existing) {
      throw new NotFoundException(`IPO with ID ${id} not found.`);
    }

    const companyId = existing.companyId;

    await this.prisma.$transaction(async (tx) => {
      // 1. Delete all IPO-owned child records
      await tx.gmpObservation.deleteMany({ where: { ipoId: id } });
      await tx.subscriptionObservation.deleteMany({ where: { ipoId: id } });
      await tx.ipoLifecycleEvent.deleteMany({ where: { ipoId: id } });
      await tx.ipoOfferCategory.deleteMany({ where: { ipoId: id } });
      await tx.ipoParticipant.deleteMany({ where: { ipoId: id } });
      await tx.ipoSourceIdentity.deleteMany({ where: { ipoId: id } });
      await tx.ipoDocument.deleteMany({ where: { ipoId: id } });
      await tx.ipoAllotmentConfig.deleteMany({ where: { ipoId: id } });
      await tx.allotmentCheckLog.deleteMany({ where: { ipoId: id } });
      await tx.allotmentCheckJobItem.deleteMany({ where: { job: { ipoId: id } } });
      await tx.allotmentCheckJob.deleteMany({ where: { ipoId: id } });
      await tx.ipoChangeEvent.deleteMany({ where: { ipoId: id } });
      await tx.fieldProvenance.deleteMany({ where: { entityId: id, entityType: 'IPO' } });

      // 2. Delete the target IPO
      await tx.ipo.delete({ where: { id } });

      // 3. Check whether the company is referenced by any remaining IPOs
      if (companyId) {
        const remainingIposCount = await tx.ipo.count({
          where: { companyId },
        });

        // If no other IPO references this company, clean up company records and delete company
        if (remainingIposCount === 0) {
          await tx.companyFinancial.deleteMany({ where: { companyId } });
          await tx.fieldProvenance.deleteMany({ where: { entityId: companyId, entityType: 'COMPANY' } });
          await tx.company.delete({ where: { id: companyId } });
        }
      }
    });

    this.ipoSyncVersion?.bumpVersion({ ipoId: id, reason: 'admin:delete-ipo' });

    return { id, message: 'IPO and associated unshared records deleted permanently.' };
  }

  /**
   * Unarchive an IPO (revert to DRAFT).
   */
  async unarchiveIpo(id: string) {
    const updated = await this.prisma.ipo.update({
      where: { id },
      data: { publicationStatus: PublicationStatus.DRAFT },
    });

    this.ipoSyncVersion?.bumpVersion({
      ipoId: id,
      status: updated.status,
      reason: 'admin:unarchive-ipo',
    });

    return {
      id: updated.id,
      publicationStatus: updated.publicationStatus,
      message: 'IPO unarchived (reverted to DRAFT).',
    };
  }

  private async saveDocuments(
    ipoId: string,
    dto: {
      drhpUrl?: string | null;
      rhpUrl?: string | null;
      prospectusUrl?: string | null;
      anchorListUrl?: string | null;
      anchorPortion?: number | null;
      anchorBidDate?: string | null;
      anchorLockIn?: string | null;
      anchorDetails?: string | null;
      anchorPrice?: number | null;
      anchorQibPct?: number | null;
      anchorLockIn30?: string | null;
      anchorLockIn90?: string | null;
      anchorInvestors?: Array<{
        anchorName: string;
        sharesAllotted?: number | null;
        amtCr?: number | null;
        pctAllocated?: number | null;
        pctOfIssue?: number | null;
      }> | null;
      documents?: Array<{
        id?: string | null;
        documentType?: DocumentType | string;
        fileName?: string | null;
        title?: string | null;
        sourceUrl?: string | null;
        url?: string | null;
      }> | null;
    },
  ) {
    const hasAnchorData =
      dto.anchorPortion !== undefined ||
      dto.anchorBidDate !== undefined ||
      dto.anchorLockIn !== undefined ||
      dto.anchorDetails !== undefined ||
      dto.anchorPrice !== undefined ||
      dto.anchorQibPct !== undefined ||
      dto.anchorLockIn30 !== undefined ||
      dto.anchorLockIn90 !== undefined ||
      dto.anchorInvestors !== undefined;

    const anchorData = hasAnchorData
      ? {
          anchorPortion: dto.anchorPortion ?? null,
          anchorBidDate: dto.anchorBidDate ?? null,
          anchorLockIn: dto.anchorLockIn ?? null,
          anchorDetails: dto.anchorDetails ?? null,
          anchorPrice: dto.anchorPrice ?? null,
          anchorQibPct: dto.anchorQibPct ?? null,
          anchorLockIn30: dto.anchorLockIn30 ?? null,
          anchorLockIn90: dto.anchorLockIn90 ?? null,
          anchorInvestors: dto.anchorInvestors ?? [],
        }
      : null;

    if (Array.isArray(dto.documents)) {
      const validIncomingDocs = dto.documents
        .map((d) => {
          const url = (d.sourceUrl || d.url || '').trim();
          const typeStr = (d.documentType || 'OTHER').toString().toUpperCase();
          let type: DocumentType = DocumentType.OTHER;
          if (typeStr.includes('DRHP')) type = DocumentType.DRHP;
          else if (typeStr.includes('RHP')) type = DocumentType.RHP;
          else if (typeStr.includes('PROSPECTUS')) type = DocumentType.PROSPECTUS;
          else if (typeStr.includes('ANCHOR')) type = DocumentType.ANCHOR_LIST;
          else if (typeStr.includes('BASIS')) type = DocumentType.BASIS_OF_ALLOTMENT;
          else if (Object.values(DocumentType).includes(typeStr as DocumentType)) {
            type = typeStr as DocumentType;
          }
          // Accept document if it has URL OR if it is ANCHOR_LIST
          if (!url && type !== DocumentType.ANCHOR_LIST) return null;
          return {
            id: (d.id || '').trim() || undefined,
            type,
            title: (d.fileName || d.title || '').trim() || null,
            url: url || null,
          };
        })
        .filter((d): d is { id: string | undefined; type: DocumentType; title: string | null; url: string | null } => d !== null);

      const existingDocs = await this.prisma.ipoDocument.findMany({
        where: { ipoId },
      });

      const processedIds = new Set<string>();

      for (const inDoc of validIncomingDocs) {
        let existing = inDoc.id
          ? existingDocs.find((e) => !processedIds.has(e.id) && e.id === inDoc.id)
          : undefined;

        if (!existing) {
          existing = existingDocs.find(
            (e) => !processedIds.has(e.id) && e.documentType === inDoc.type,
          );
        }

        const currentExtraction = (existing?.extractionData as object) || {};
        const extraction = inDoc.type === DocumentType.ANCHOR_LIST
          ? (anchorData !== null
              ? { ...currentExtraction, ...anchorData }
              : (existing?.extractionData ? currentExtraction : null))
          : existing?.extractionData;

        if (existing) {
          processedIds.add(existing.id);
          await this.prisma.ipoDocument.update({
            where: { id: existing.id },
            data: {
              documentType: inDoc.type,
              ...(inDoc.url ? { sourceUrl: inDoc.url } : {}),
              fileName: inDoc.title ?? existing.fileName,
              parsingStatus: 'PARSED',
              ...(extraction ? { extractionData: extraction as any } : {}),
            },
          });
        } else {
          const created = await this.prisma.ipoDocument.create({
            data: {
              ipoId,
              documentType: inDoc.type,
              sourceUrl: inDoc.url,
              fileName: inDoc.title ?? (inDoc.type === DocumentType.ANCHOR_LIST ? 'Anchor List' : null),
              source: 'MANUAL_UPLOAD',
              parsingStatus: 'PARSED',
              ...(extraction ? { extractionData: extraction as any } : {}),
            },
          });
          processedIds.add(created.id);
        }
      }

      // If anchorData was provided OR if an existing ANCHOR_LIST doc already exists with data, ensure it is preserved & updated
      const existingAnchor = existingDocs.find((e) => e.documentType === DocumentType.ANCHOR_LIST);
      if (existingAnchor && !processedIds.has(existingAnchor.id)) {
        const ext = (existingAnchor.extractionData as any) || {};
        const hasExistingData = (Array.isArray(ext.anchorInvestors) && ext.anchorInvestors.length > 0) || !!ext.anchorPortion || !!ext.anchorDetails;
        if (anchorData !== null || hasExistingData) {
          processedIds.add(existingAnchor.id);
          if (anchorData !== null) {
            const merged = { ...ext, ...anchorData };
            await this.prisma.ipoDocument.update({
              where: { id: existingAnchor.id },
              data: {
                extractionData: merged as any,
              },
            });
          }
        }
      } else if (!existingAnchor && anchorData !== null) {
        const createdAnchor = await this.prisma.ipoDocument.create({
          data: {
            ipoId,
            documentType: DocumentType.ANCHOR_LIST,
            fileName: 'Anchor List',
            sourceUrl: dto.anchorListUrl?.trim() || null,
            source: 'MANUAL_UPLOAD',
            parsingStatus: 'PARSED',
            extractionData: anchorData as any,
          },
        });
        processedIds.add(createdAnchor.id);
      }

      const toDelete = existingDocs.filter((e) => {
        if (processedIds.has(e.id)) return false;
        // Never delete an existing ANCHOR_LIST document if it has extractionData or anchor investors, unless explicitly cleared
        if (e.documentType === DocumentType.ANCHOR_LIST) {
          const ext = e.extractionData as any;
          if (ext && (ext.anchorInvestors?.length > 0 || ext.anchorPortion || ext.anchorDetails)) {
            return false;
          }
        }
        return true;
      });

      for (const delDoc of toDelete) {
        await this.prisma.ipoDocument.delete({ where: { id: delDoc.id } });
      }

      return;
    }

    const docs = [
      { type: DocumentType.DRHP, url: dto.drhpUrl, title: 'DRHP Prospectus' },
      { type: DocumentType.RHP, url: dto.rhpUrl, title: 'RHP Prospectus' },
      { type: DocumentType.PROSPECTUS, url: dto.prospectusUrl, title: 'Final Prospectus' },
      {
        type: DocumentType.ANCHOR_LIST,
        url: dto.anchorListUrl,
        title: 'Anchor List',
        extractionData: anchorData,
      },
    ];

    for (const doc of docs) {
      const hasUrl = doc.url !== undefined && doc.url !== null;
      const isAnchorWithData = doc.type === DocumentType.ANCHOR_LIST && anchorData !== null;

      if (hasUrl || isAnchorWithData) {
        const cleanUrl = doc.url?.trim() || null;
        const existing = await this.prisma.ipoDocument.findFirst({
          where: { ipoId, documentType: doc.type },
        });

        const currentExtraction = (existing?.extractionData as object) || {};
        const extraction = doc.extractionData
          ? { ...currentExtraction, ...doc.extractionData }
          : existing?.extractionData;

        if (cleanUrl || isAnchorWithData) {
          if (existing) {
            await this.prisma.ipoDocument.update({
              where: { id: existing.id },
              data: {
                ...(cleanUrl ? { sourceUrl: cleanUrl } : {}),
                fileName: doc.title,
                ...(extraction ? { extractionData: extraction as any } : {}),
              },
            });
          } else {
            await this.prisma.ipoDocument.create({
              data: {
                ipoId,
                documentType: doc.type,
                sourceUrl: cleanUrl,
                fileName: doc.title,
                source: 'MANUAL_UPLOAD',
                parsingStatus: 'PARSED',
                ...(extraction ? { extractionData: extraction as any } : {}),
              },
            });
          }
        }
      }
    }
  }

  private normalizeExchangeListing(val?: any): ExchangeListing | undefined {
    if (!val) return undefined;
    const str = String(val).trim().toUpperCase();
    if (str.includes('BOTH') || (str.includes('NSE') && str.includes('BSE'))) {
      return ExchangeListing.BOTH;
    }
    if (str.includes('NSE') || str.includes('EMERGE')) {
      return ExchangeListing.NSE;
    }
    if (str.includes('BSE')) {
      return ExchangeListing.BSE;
    }
    if (Object.values(ExchangeListing).includes(str as any)) {
      return str as ExchangeListing;
    }
    return undefined;
  }

  private normalizeMarketSegment(val?: any): MarketSegment | undefined {
    if (!val) return undefined;
    const str = String(val).trim().toUpperCase();
    if (str.includes('SME')) {
      return MarketSegment.SME;
    }
    if (str.includes('MAINBOARD') || str.includes('MAIN')) {
      return MarketSegment.MAINBOARD;
    }
    if (Object.values(MarketSegment).includes(str as any)) {
      return str as MarketSegment;
    }
    return undefined;
  }

  private normalizePublicationStatus(val?: any): PublicationStatus | undefined {
    if (!val) return undefined;
    const str = String(val).trim().toUpperCase();
    if (str.includes('PUBLISHED')) {
      return PublicationStatus.PUBLISHED;
    }
    if (str.includes('ARCHIVED')) {
      return PublicationStatus.ARCHIVED;
    }
    if (str.includes('DRAFT')) {
      return PublicationStatus.DRAFT;
    }
    if (Object.values(PublicationStatus).includes(str as any)) {
      return str as PublicationStatus;
    }
    return undefined;
  }

  private normalizeIncomingAddOnlyItem(item: any) {
    const rawIpo = item?.ipo && typeof item.ipo === 'object' ? item.ipo : item || {};
    const rawCompany = {
      ...(rawIpo.company && typeof rawIpo.company === 'object' ? rawIpo.company : {}),
      ...(item?.company && typeof item.company === 'object' ? item.company : {}),
    };
    const rawLifecycle = {
      ...(rawIpo.lifecycle && typeof rawIpo.lifecycle === 'object' ? rawIpo.lifecycle : {}),
      ...(item?.lifecycle && typeof item.lifecycle === 'object' ? item.lifecycle : {}),
    };
    const rawAllotmentConfig = {
      ...(rawIpo.allotmentConfig && typeof rawIpo.allotmentConfig === 'object' ? rawIpo.allotmentConfig : {}),
      ...(item?.allotmentConfig && typeof item.allotmentConfig === 'object' ? item.allotmentConfig : {}),
    };
    const rawGmp = {
      ...(rawIpo.gmp && typeof rawIpo.gmp === 'object' ? rawIpo.gmp : {}),
      ...(item?.gmp && typeof item.gmp === 'object' ? item.gmp : {}),
    };
    const rawGmpSub = rawIpo.gmpSubscription || item?.gmpSubscription || {};
    const rawIdentifiers = {
      ...(rawIpo.identifiers && typeof rawIpo.identifiers === 'object' ? rawIpo.identifiers : {}),
      ...(item?.identifiers && typeof item.identifiers === 'object' ? item.identifiers : {}),
    };
    const rawCanonical = {
      ...(rawIpo.canonical && typeof rawIpo.canonical === 'object' ? rawIpo.canonical : {}),
      ...(item?.canonical && typeof item.canonical === 'object' ? item.canonical : {}),
    };
    const rawValuation = {
      ...(rawIpo.valuation && typeof rawIpo.valuation === 'object' ? rawIpo.valuation : {}),
      ...(item?.valuation && typeof item.valuation === 'object' ? item.valuation : {}),
    };
    const rawTimeline = {
      ...(rawIpo.timeline && typeof rawIpo.timeline === 'object' ? rawIpo.timeline : {}),
      ...(item?.timeline && typeof item.timeline === 'object' ? item.timeline : {}),
    };
    const rawOffer = {
      ...(rawIpo.offer && typeof rawIpo.offer === 'object' ? rawIpo.offer : {}),
      ...(item?.offer && typeof item.offer === 'object' ? item.offer : {}),
    };
    const rawResearch = {
      ...(rawIpo.research && typeof rawIpo.research === 'object' ? rawIpo.research : {}),
      ...(item?.research && typeof item.research === 'object' ? item.research : {}),
    };
    const arrayParticipants = Array.isArray(rawIpo.participants)
      ? rawIpo.participants
      : Array.isArray(item?.participants)
        ? item.participants
        : [];
    const arrayRegistrar = arrayParticipants.find(
      (p: any) => p && (String(p.role).toUpperCase() === 'REGISTRAR' || String(p.type).toUpperCase() === 'REGISTRAR'),
    );
    const arrayLeadManagers = arrayParticipants.filter(
      (p: any) => p && (String(p.role).toUpperCase() === 'BRLM' || String(p.role).toUpperCase() === 'LEAD_MANAGER' || String(p.role).toUpperCase() === 'CO_BRLM'),
    );

    const rawParticipants: Record<string, any> = {
      ...(rawIpo.participants && typeof rawIpo.participants === 'object' && !Array.isArray(rawIpo.participants) ? rawIpo.participants : {}),
      ...(item?.participants && typeof item.participants === 'object' && !Array.isArray(item.participants) ? item.participants : {}),
    };

    if (arrayRegistrar) {
      if (arrayRegistrar.name && !rawParticipants.registrarName) rawParticipants.registrarName = arrayRegistrar.name;
      if (arrayRegistrar.phone && !rawParticipants.registrarPhone) rawParticipants.registrarPhone = arrayRegistrar.phone;
      if (arrayRegistrar.email && !rawParticipants.registrarEmail) rawParticipants.registrarEmail = arrayRegistrar.email;
      if (arrayRegistrar.website && !rawParticipants.registrarWebsite) rawParticipants.registrarWebsite = arrayRegistrar.website;
    }
    if (arrayLeadManagers.length > 0 && !rawParticipants.leadManagers && !rawParticipants.leadManager) {
      rawParticipants.leadManagers = arrayLeadManagers.map((lm: any) => lm.name).filter(Boolean);
    }

    if (item?.registrarName && !rawParticipants.registrarName) rawParticipants.registrarName = item.registrarName;
    if (rawIpo?.registrarName && !rawParticipants.registrarName) rawParticipants.registrarName = rawIpo.registrarName;
    if (item?.registrarPhone && !rawParticipants.registrarPhone) rawParticipants.registrarPhone = item.registrarPhone;
    if (rawIpo?.registrarPhone && !rawParticipants.registrarPhone) rawParticipants.registrarPhone = rawIpo.registrarPhone;
    if (item?.registrarEmail && !rawParticipants.registrarEmail) rawParticipants.registrarEmail = item.registrarEmail;
    if (rawIpo?.registrarEmail && !rawParticipants.registrarEmail) rawParticipants.registrarEmail = rawIpo.registrarEmail;
    if (item?.registrarWebsite && !rawParticipants.registrarWebsite) rawParticipants.registrarWebsite = item.registrarWebsite;
    if (rawIpo?.registrarWebsite && !rawParticipants.registrarWebsite) rawParticipants.registrarWebsite = rawIpo.registrarWebsite;
    const rawFinancials = Array.isArray(rawIpo.financials)
      ? rawIpo.financials
      : Array.isArray(item?.financials)
        ? item.financials
        : Array.isArray(rawCompany.financials)
          ? rawCompany.financials
          : [];
    const rawDocuments = Array.isArray(rawIpo.documents)
      ? rawIpo.documents
      : Array.isArray(item?.documents)
        ? item.documents
        : [];
    const rawAnchorInvestors = Array.isArray(rawIpo.anchorInvestors)
      ? rawIpo.anchorInvestors
      : Array.isArray(item?.anchorInvestors)
        ? item.anchorInvestors
        : [];

    const targetIpoId = (
      item?.id ||
      item?.ipoId ||
      item?.targetIpoId ||
      rawIpo.id ||
      rawIpo.ipoId ||
      rawIpo.targetIpoId
    )?.trim?.();

    const cin = (
      rawIdentifiers.cin ||
      rawCompany.cin ||
      rawIpo.company?.cin ||
      item?.cin ||
      rawIpo.cin
    )?.trim?.();

    const isin = (
      rawIdentifiers.isin ||
      rawIpo.isin ||
      rawCanonical.isin ||
      item?.isin
    )?.trim?.().toUpperCase();

    const symbol = (
      rawIdentifiers.tradingSymbol ||
      rawIdentifiers.symbol ||
      rawIdentifiers.nseSymbol ||
      rawIdentifiers.bseSymbol ||
      item?.tradingSymbol ||
      item?.symbol ||
      item?.nseSymbol ||
      item?.bseSymbol ||
      rawIpo.tradingSymbol ||
      rawIpo.symbol ||
      rawIpo.nseSymbol ||
      rawIpo.bseSymbol ||
      rawCanonical.symbol ||
      rawCanonical.tradingSymbol
    )?.trim?.().toUpperCase();

    const nseSymbol = (rawIdentifiers.nseSymbol || item?.nseSymbol || rawIpo.nseSymbol)?.trim?.().toUpperCase();
    const bseSymbol = (rawIdentifiers.bseSymbol || item?.bseSymbol || rawIpo.bseSymbol)?.trim?.().toUpperCase();

    const legalName = (
      rawIpo.legalCompanyName ||
      item?.legalCompanyName ||
      rawCompany.legalName ||
      rawIpo.company?.legalName ||
      item?.legalName ||
      rawCompany.companyName ||
      item?.companyName ||
      rawCompany.displayName ||
      rawIpo.displayName ||
      item?.displayName ||
      item?.ipoName ||
      rawIpo.name ||
      item?.name
    )?.trim?.();

    const displayName = (
      rawIpo.displayName ||
      item?.displayName ||
      rawCompany.displayName ||
      rawIpo.company?.displayName ||
      item?.companyName ||
      item?.ipoName ||
      rawIpo.legalCompanyName ||
      item?.legalCompanyName ||
      rawCompany.legalName ||
      rawIpo.company?.legalName ||
      item?.name
    )?.trim?.();

    const inputName =
      legalName ||
      displayName ||
      item?._sourceFileName?.replace(/\.json$/i, '') ||
      'Unknown IPO';

    const exchange = this.normalizeExchangeListing(
      rawCanonical.exchangeListing ||
      rawCanonical.exchange ||
      rawIpo.exchange ||
      item?.exchange ||
      item?.listingExchange
    );

    const marketSegment = this.normalizeMarketSegment(
      rawCanonical.marketSegment ||
      rawIpo.marketSegment ||
      item?.marketSegment ||
      item?.issueType
    );

    const publicationStatus = this.normalizePublicationStatus(
      rawCanonical.publicationStatus ||
      rawIpo.publicationStatus ||
      item?.publicationStatus
    );

    const sourceSlug = (
      item?.slug ||
      rawIpo?.slug ||
      item?.ipoGuruSlug ||
      (rawIdentifiers as any)?.ipoGuruSlug ||
      item?._sourceSlug ||
      ''
    )?.trim?.() || undefined;

    return {
      rawIpo,
      rawCompany,
      rawLifecycle,
      rawAllotmentConfig,
      rawGmp,
      rawGmpSub,
      rawIdentifiers,
      rawCanonical,
      rawValuation,
      rawTimeline,
      rawOffer,
      rawParticipants,
      rawFinancials,
      rawDocuments,
      rawAnchorInvestors,
      targetIpoId,
      cin,
      isin,
      symbol,
      nseSymbol,
      bseSymbol,
      legalName,
      displayName,
      inputName,
      exchange,
      marketSegment,
      publicationStatus,
      sourceSlug,
      rawResearch,
    };
  }

}
