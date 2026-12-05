import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import {
  NotificationTemplate,
  PublicationStatus,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import {
  CreateNotificationTemplateDto,
  NotificationTemplateQueryDto,
  UpdateNotificationTemplateDto,
} from './dto/notification-template.dto';
import {
  DEFAULT_NOTIFICATION_TEMPLATES,
  renderNotificationTemplate,
} from './notification-template.catalog';
import { CreateNotificationInput } from './notification.types';

export interface NotificationTemplateDispatchHandle {
  suppressed: boolean;
  apply: (
    input: CreateNotificationInput,
    variables: Record<string, string | number | null | undefined>,
  ) => CreateNotificationInput;
}

const CACHE_TTL_MS = 15_000;

@Injectable()
export class NotificationTemplateService implements OnModuleInit {
  private readonly logger = new Logger(NotificationTemplateService.name);
  private templateCache: Map<string, NotificationTemplate> = new Map();
  private cacheLoadedAt = 0;
  private seededInProcess = false;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    await this.ensureSeededDefaults().catch((err: unknown) => {
      this.logger.warn(
        `Notification templates default seed skipped: ${(err as Error)?.message || err}`,
      );
    });
  }

  private hasDelegate(): boolean {
    return Boolean(
      (this.prisma as unknown as { notificationTemplate?: unknown })
        ?.notificationTemplate &&
        typeof (
          this.prisma as unknown as {
            notificationTemplate?: { findMany?: unknown };
          }
        ).notificationTemplate?.findMany === 'function',
    );
  }

  public invalidateCache(): void {
    this.cacheLoadedAt = 0;
    this.templateCache.clear();
  }

  public async ensureSeededDefaults(): Promise<void> {
    if (this.seededInProcess || !this.hasDelegate()) {
      return;
    }

    const now = new Date();
    const data = DEFAULT_NOTIFICATION_TEMPLATES.map((tpl) => ({
      key: tpl.key,
      name: tpl.name,
      description: tpl.description,
      category: tpl.category,
      notificationType: tpl.notificationType,
      titleTemplate: tpl.titleTemplate,
      bodyTemplate: tpl.bodyTemplate,
      defaultTitle: tpl.titleTemplate,
      defaultBody: tpl.bodyTemplate,
      variables: tpl.variables,
      status: PublicationStatus.PUBLISHED,
      isEnabled: true,
      isSystem: true,
      displayOrder: tpl.displayOrder,
      publishedAt: now,
    }));

    if (typeof this.prisma.notificationTemplate.createMany === 'function') {
      await this.prisma.notificationTemplate.createMany({
        data,
        skipDuplicates: true,
      });
    } else {
      for (const item of data) {
        const exists = await this.prisma.notificationTemplate.findUnique({
          where: { key: item.key },
        });
        if (!exists) {
          await this.prisma.notificationTemplate.create({ data: item });
        }
      }
    }

    this.seededInProcess = true;
  }

  async listTemplates(query?: NotificationTemplateQueryDto) {
    await this.ensureSeededDefaults();

    const rows = await this.prisma.notificationTemplate.findMany({
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    });

    const filtered = rows.filter((row) => {
      if (query?.status && query.status !== 'ALL' && row.status !== query.status) {
        return false;
      }
      if (
        query?.category &&
        query.category !== 'ALL' &&
        row.category.toUpperCase() !== query.category.toUpperCase()
      ) {
        return false;
      }
      if (query?.search) {
        const q = query.search.toLowerCase();
        const hay = `${row.key} ${row.name} ${row.description || ''} ${row.titleTemplate} ${row.bodyTemplate}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return {
      items: filtered,
      counts: {
        total: rows.length,
        published: rows.filter((r) => r.status === PublicationStatus.PUBLISHED).length,
        draft: rows.filter((r) => r.status === PublicationStatus.DRAFT).length,
        archived: rows.filter((r) => r.status === PublicationStatus.ARCHIVED).length,
      },
    };
  }

  async getTemplateById(id: string): Promise<NotificationTemplate> {
    await this.ensureSeededDefaults();
    const template = await this.prisma.notificationTemplate.findUnique({
      where: { id },
    });
    if (!template) {
      throw new NotFoundException(`Notification template '${id}' not found`);
    }
    return template;
  }

  async getTemplateByKey(key: string): Promise<NotificationTemplate | null> {
    if (!this.hasDelegate()) {
      return null;
    }

    const now = Date.now();
    if (
      this.cacheLoadedAt > 0 &&
      now - this.cacheLoadedAt < CACHE_TTL_MS &&
      this.templateCache.size > 0
    ) {
      return this.templateCache.get(key) ?? null;
    }

    try {
      await this.ensureSeededDefaults();
      const rows = await this.prisma.notificationTemplate.findMany();
      const nextMap = new Map<string, NotificationTemplate>();
      for (const row of rows) {
        nextMap.set(row.key, row);
      }
      this.templateCache = nextMap;
      this.cacheLoadedAt = now;
      return nextMap.get(key) ?? null;
    } catch {
      return null;
    }
  }

  async prepareTemplateDispatch(
    key: string,
  ): Promise<NotificationTemplateDispatchHandle> {
    const template = await this.getTemplateByKey(key);
    if (!template) {
      return {
        suppressed: false,
        apply: (input) => input,
      };
    }

    if (
      template.status !== PublicationStatus.PUBLISHED ||
      !template.isEnabled
    ) {
      return {
        suppressed: true,
        apply: (input) => input,
      };
    }

    return {
      suppressed: false,
      apply: (input, variables) => ({
        ...input,
        type: template.notificationType,
        title:
          renderNotificationTemplate(template.titleTemplate, variables).trim() ||
          input.title,
        message:
          renderNotificationTemplate(template.bodyTemplate, variables).trim() ||
          input.message,
      }),
    };
  }

  async createTemplate(
    dto: CreateNotificationTemplateDto,
  ): Promise<NotificationTemplate> {
    await this.ensureSeededDefaults();
    const normalizedKey = dto.key.trim().toUpperCase();

    const existing = await this.prisma.notificationTemplate.findUnique({
      where: { key: normalizedKey },
    });
    if (existing) {
      throw new ConflictException(
        `Notification template with key '${normalizedKey}' already exists`,
      );
    }

    const status = dto.status ?? PublicationStatus.DRAFT;
    const count = await this.prisma.notificationTemplate.count();

    const created = await this.prisma.notificationTemplate.create({
      data: {
        key: normalizedKey,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        category: dto.category.trim().toUpperCase(),
        notificationType: dto.notificationType,
        titleTemplate: dto.titleTemplate.trim(),
        bodyTemplate: dto.bodyTemplate.trim(),
        defaultTitle: dto.titleTemplate.trim(),
        defaultBody: dto.bodyTemplate.trim(),
        variables: dto.variables ?? ['companyName', 'symbol', 'symbolText'],
        status,
        isEnabled: dto.isEnabled ?? true,
        isSystem: false,
        displayOrder: dto.displayOrder ?? count + 1,
        publishedAt: status === PublicationStatus.PUBLISHED ? new Date() : null,
      },
    });

    this.invalidateCache();
    return created;
  }

  async updateTemplate(
    id: string,
    dto: UpdateNotificationTemplateDto,
  ): Promise<NotificationTemplate> {
    const existing = await this.getTemplateById(id);
    const nextStatus = dto.status ?? existing.status;

    const updated = await this.prisma.notificationTemplate.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.category !== undefined
          ? { category: dto.category.trim().toUpperCase() }
          : {}),
        ...(dto.notificationType !== undefined
          ? { notificationType: dto.notificationType }
          : {}),
        ...(dto.titleTemplate !== undefined
          ? { titleTemplate: dto.titleTemplate.trim() }
          : {}),
        ...(dto.bodyTemplate !== undefined
          ? { bodyTemplate: dto.bodyTemplate.trim() }
          : {}),
        ...(dto.variables !== undefined ? { variables: dto.variables } : {}),
        ...(dto.isEnabled !== undefined ? { isEnabled: dto.isEnabled } : {}),
        ...(dto.displayOrder !== undefined
          ? { displayOrder: dto.displayOrder }
          : {}),
        status: nextStatus,
        ...(nextStatus === PublicationStatus.PUBLISHED &&
        existing.status !== PublicationStatus.PUBLISHED
          ? { publishedAt: new Date() }
          : {}),
      },
    });

    this.invalidateCache();
    return updated;
  }

  async publishTemplate(id: string): Promise<NotificationTemplate> {
    await this.getTemplateById(id);
    const updated = await this.prisma.notificationTemplate.update({
      where: { id },
      data: {
        status: PublicationStatus.PUBLISHED,
        isEnabled: true,
        publishedAt: new Date(),
      },
    });
    this.invalidateCache();
    return updated;
  }

  async unpublishTemplate(id: string): Promise<NotificationTemplate> {
    await this.getTemplateById(id);
    const updated = await this.prisma.notificationTemplate.update({
      where: { id },
      data: {
        status: PublicationStatus.DRAFT,
      },
    });
    this.invalidateCache();
    return updated;
  }

  async resetToDefault(id: string): Promise<NotificationTemplate> {
    const existing = await this.getTemplateById(id);
    const catalogDefault = DEFAULT_NOTIFICATION_TEMPLATES.find(
      (t) => t.key === existing.key,
    );

    const updated = await this.prisma.notificationTemplate.update({
      where: { id },
      data: {
        titleTemplate: catalogDefault?.titleTemplate ?? existing.defaultTitle,
        bodyTemplate: catalogDefault?.bodyTemplate ?? existing.defaultBody,
        ...(catalogDefault
          ? {
              name: catalogDefault.name,
              description: catalogDefault.description,
              variables: catalogDefault.variables,
              notificationType: catalogDefault.notificationType,
            }
          : {}),
      },
    });

    this.invalidateCache();
    return updated;
  }

  async deleteTemplate(id: string): Promise<{ id: string; deleted: boolean }> {
    const existing = await this.getTemplateById(id);
    if (existing.isSystem) {
      throw new BadRequestException(
        'System notification templates cannot be deleted; unpublish or reset to default instead.',
      );
    }

    await this.prisma.notificationTemplate.delete({ where: { id } });
    this.invalidateCache();
    return { id, deleted: true };
  }
}
