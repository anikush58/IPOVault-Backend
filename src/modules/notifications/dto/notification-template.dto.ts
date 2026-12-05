import { z } from 'zod';
import { NotificationType, PublicationStatus } from '@prisma/client';

export const notificationTemplateQuerySchema = z.object({
  status: z.enum(['ALL', 'DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  category: z.string().trim().max(40).optional(),
  search: z.string().trim().max(120).optional(),
});

export type NotificationTemplateQueryDto = z.infer<
  typeof notificationTemplateQuerySchema
>;

export const createNotificationTemplateSchema = z.object({
  key: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[A-Za-z0-9_]+$/, 'Key must contain only letters, numbers, and underscores'),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional().nullable(),
  category: z.string().trim().min(2).max(40).default('CUSTOM'),
  notificationType: z.nativeEnum(NotificationType),
  titleTemplate: z.string().trim().min(1).max(200),
  bodyTemplate: z.string().trim().min(1).max(2000),
  variables: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  status: z.nativeEnum(PublicationStatus).optional(),
  isEnabled: z.boolean().optional(),
  displayOrder: z.number().int().min(0).max(10000).optional(),
});

export type CreateNotificationTemplateDto = z.infer<
  typeof createNotificationTemplateSchema
>;

export const updateNotificationTemplateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  category: z.string().trim().min(2).max(40).optional(),
  notificationType: z.nativeEnum(NotificationType).optional(),
  titleTemplate: z.string().trim().min(1).max(200).optional(),
  bodyTemplate: z.string().trim().min(1).max(2000).optional(),
  variables: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  status: z.nativeEnum(PublicationStatus).optional(),
  isEnabled: z.boolean().optional(),
  displayOrder: z.number().int().min(0).max(10000).optional(),
});

export type UpdateNotificationTemplateDto = z.infer<
  typeof updateNotificationTemplateSchema
>;
