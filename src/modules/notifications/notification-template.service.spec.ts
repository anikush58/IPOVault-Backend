import { BadRequestException } from '@nestjs/common';
import { NotificationType, PublicationStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { DiscoveryQualityGateService } from '../discovery/discovery-quality-gate.service';
import { NotificationEventGenerator } from './notification-event.generator';
import { NotificationOrchestratorService } from './notification-orchestrator.service';
import { NotificationRepository } from './notification.repository';
import {
  DEFAULT_NOTIFICATION_TEMPLATES,
  NotificationTemplateKey,
  renderNotificationTemplate,
} from './notification-template.catalog';
import { NotificationTemplateService } from './notification-template.service';

type TemplateRow = Record<string, unknown> & { id: string; key: string };

describe('NotificationTemplateService & Orchestrator Template Integration', () => {
  const buildInMemoryPrisma = () => {
    const store: TemplateRow[] = [];
    return {
      notificationTemplate: {
        createMany: jest.fn(
          async ({
            data,
            skipDuplicates,
          }: {
            data: Array<Record<string, unknown> & { key: string }>;
            skipDuplicates?: boolean;
          }) => {
            let count = 0;
            for (const row of data) {
              if (skipDuplicates && store.some((r) => r.key === row.key)) {
                continue;
              }
              store.push({
                id: `tpl-${store.length + 1}`,
                createdAt: new Date(),
                updatedAt: new Date(),
                ...row,
              });
              count++;
            }
            return { count };
          },
        ),
        findMany: jest.fn(async () => [...store]),
        findUnique: jest.fn(
          async ({ where }: { where: { id?: string; key?: string } }) => {
            return (
              store.find((r) =>
                where.id ? r.id === where.id : r.key === where.key,
              ) || null
            );
          },
        ),
        count: jest.fn(async () => store.length),
        create: jest.fn(
          async ({
            data,
          }: {
            data: Record<string, unknown> & { key: string };
          }) => {
            const item: TemplateRow = {
              id: `tpl-${store.length + 1}`,
              createdAt: new Date(),
              updatedAt: new Date(),
              ...data,
            };
            store.push(item);
            return item;
          },
        ),
        update: jest.fn(
          async ({
            where,
            data,
          }: {
            where: { id: string };
            data: Record<string, unknown>;
          }) => {
            const idx = store.findIndex((r) => r.id === where.id);
            store[idx] = {
              ...store[idx],
              ...data,
              updatedAt: new Date(),
            };
            return store[idx];
          },
        ),
        delete: jest.fn(async ({ where }: { where: { id: string } }) => {
          const idx = store.findIndex((r) => r.id === where.id);
          const [removed] = store.splice(idx, 1);
          return removed;
        }),
      },
      _store: store,
    };
  };

  it('seeds all 14 system notifications as editable templates and preserves published defaults', async () => {
    const prismaMock = buildInMemoryPrisma();
    const svc = new NotificationTemplateService(
      prismaMock as unknown as PrismaService,
    );

    const res = await svc.listTemplates();
    expect(res.items).toHaveLength(DEFAULT_NOTIFICATION_TEMPLATES.length);
    expect(res.counts.total).toBe(14);
    expect(res.counts.published).toBe(14);
    expect(res.counts.draft).toBe(0);

    const keys = res.items.map((i) => i.key);
    expect(keys).toContain(NotificationTemplateKey.NEW_IPO_PUBLISHED);
    expect(keys).toContain(NotificationTemplateKey.IPO_ALLOTMENT_OUT);
    expect(keys).toContain(NotificationTemplateKey.ALLOTMENT_ALLOTTED);
    expect(keys).toContain(NotificationTemplateKey.IPO_LISTED_PRICE);
  });

  it('supports draft edits, publishing, unpublishing, reset to default, and protects system templates from deletion', async () => {
    const prismaMock = buildInMemoryPrisma();
    const svc = new NotificationTemplateService(
      prismaMock as unknown as PrismaService,
    );

    const list = await svc.listTemplates();
    const allotOut = list.items.find(
      (i) => i.key === NotificationTemplateKey.IPO_ALLOTMENT_OUT,
    )!;

    const drafted = await svc.updateTemplate(allotOut.id, {
      titleTemplate: 'Allotment Live: {companyName}!',
      bodyTemplate: 'Tap now to check {companyName}{symbolText} allotment!',
      status: PublicationStatus.DRAFT,
    });
    expect(drafted.status).toBe(PublicationStatus.DRAFT);

    const published = await svc.publishTemplate(allotOut.id);
    expect(published.status).toBe(PublicationStatus.PUBLISHED);
    expect(published.titleTemplate).toBe('Allotment Live: {companyName}!');

    const reset = await svc.resetToDefault(allotOut.id);
    expect(reset.titleTemplate).toBe('IPO Allotment Out');

    await expect(svc.deleteTemplate(allotOut.id)).rejects.toThrow(
      BadRequestException,
    );

    const custom = await svc.createTemplate({
      key: 'custom_alert_1',
      name: 'Custom Promo Alert',
      category: 'CUSTOM',
      notificationType: NotificationType.IPO_OPENED,
      titleTemplate: 'Custom Title: {companyName}',
      bodyTemplate: 'Custom body for {companyName}',
    });
    expect(custom.key).toBe('CUSTOM_ALERT_1');
    expect(custom.status).toBe(PublicationStatus.DRAFT);

    const delRes = await svc.deleteTemplate(custom.id);
    expect(delRes.deleted).toBe(true);
  });

  it('renders custom published templates in NotificationOrchestratorService and suppresses DRAFT templates', async () => {
    const prismaMock = buildInMemoryPrisma();
    const tplSvc = new NotificationTemplateService(
      prismaMock as unknown as PrismaService,
    );
    const list = await tplSvc.listTemplates();
    const allotOut = list.items.find(
      (i) => i.key === NotificationTemplateKey.IPO_ALLOTMENT_OUT,
    )!;

    await tplSvc.updateTemplate(allotOut.id, {
      titleTemplate: 'Allotment Result Out: {companyName}',
      bodyTemplate: 'Check your {companyName}{symbolText} shares right now.',
      status: PublicationStatus.PUBLISHED,
    });

    const orchestratorPrisma = {
      ipo: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'ipo-tpl-1',
          status: 'ALLOTMENT_COMPLETED',
          allotmentResultAvailableAt: new Date(),
          symbol: 'MATANGI',
          publicationStatus: 'PUBLISHED',
          company: { displayName: 'Matangi Rubber', legalName: 'Matangi Rubber Ltd' },
        }),
      },
      userSavedPan: {
        findMany: jest.fn().mockResolvedValue([{ userId: 'user-1' }]),
      },
      allotmentCheckJob: {
        findMany: jest.fn().mockResolvedValue([{ userId: 'user-1' }]),
      },
      allotmentCheckLog: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      notification: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      userIpoApplication: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      ipoInvestment: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      userPushToken: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      userEntitlement: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const repoMock = {
      createNotification: jest.fn().mockResolvedValue({ id: 'notif-1' }),
    };

    const orchestrator = new NotificationOrchestratorService(
      orchestratorPrisma as unknown as PrismaService,
      repoMock as unknown as NotificationRepository,
      new NotificationEventGenerator(),
      { evaluateQualityGate: jest.fn() } as unknown as DiscoveryQualityGateService,
      tplSvc,
    );

    const resPublished = await orchestrator.processAllotmentOutEvent('ipo-tpl-1');
    expect(resPublished.createdCount).toBe(1);
    expect(repoMock.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Allotment Result Out: Matangi Rubber',
        message: 'Check your Matangi Rubber (MATANGI) shares right now.',
      }),
    );

    repoMock.createNotification.mockClear();
    await tplSvc.unpublishTemplate(allotOut.id);

    const resDraft = await orchestrator.processAllotmentOutEvent('ipo-tpl-1');
    expect(resDraft.createdCount).toBe(0);
    expect(repoMock.createNotification).not.toHaveBeenCalled();

    expect(
      renderNotificationTemplate('Hi {companyName}{unknownToken}', {
        companyName: 'Matangi',
      }),
    ).toBe('Hi Matangi{unknownToken}');
  });
});
