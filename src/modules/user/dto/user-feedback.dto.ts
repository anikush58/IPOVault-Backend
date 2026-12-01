import { z } from 'zod';

export const submitFeedbackBodySchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Feedback message is required')
    .max(4000, 'Feedback message must be under 4000 characters'),
  platform: z.string().trim().max(40).optional(),
  appVersion: z.string().trim().max(40).optional(),
  isLaunchPromo: z.boolean().optional(),
});

export type SubmitFeedbackBodyDto = z.infer<typeof submitFeedbackBodySchema>;

export const feedbackListQuerySchema = z.object({
  q: z.string().optional(),
  status: z.enum(['ALL', 'OPEN', 'RESOLVED']).optional().default('ALL'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type FeedbackListQueryDto = z.infer<typeof feedbackListQuerySchema>;

export const updateFeedbackBodySchema = z.object({
  status: z.enum(['OPEN', 'RESOLVED']).optional(),
  adminNote: z.string().trim().max(2000).optional(),
});

export type UpdateFeedbackBodyDto = z.infer<typeof updateFeedbackBodySchema>;
