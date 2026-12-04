import { z } from 'zod';

export const syncApplicationItemSchema = z.object({
  ipoId: z.string().trim().min(1, 'ipoId is required'),
  status: z.enum(['APPLIED', 'WITHDRAWN']).optional().default('APPLIED'),
});

export const syncApplicationsBodySchema = z
  .object({
    ipoIds: z.array(z.string().trim().min(1)).optional(),
    applications: z.array(syncApplicationItemSchema).optional(),
  })
  .refine(
    (data) =>
      (data.ipoIds && data.ipoIds.length > 0) ||
      (data.applications && data.applications.length > 0),
    {
      message: 'ipoIds or applications must contain at least one item',
    },
  );

export type SyncApplicationsBodyDto = z.infer<typeof syncApplicationsBodySchema>;
