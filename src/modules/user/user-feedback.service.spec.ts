import { NotFoundException } from '@nestjs/common';
import { UserFeedbackService } from './user-feedback.service';
import { AppException } from '../../common/errors/app.exception';

describe('UserFeedbackService', () => {
  let service: UserFeedbackService;
  let prisma: {
    userFeedback: {
      create: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };

  beforeEach(() => {
    prisma = {
      userFeedback: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };
    service = new UserFeedbackService(prisma as any);
  });

  describe('submitFeedback', () => {
    it('creates an OPEN feedback record for an authenticated user', async () => {
      const createdAt = new Date('2026-12-01T10:00:00.000Z');
      prisma.userFeedback.create.mockResolvedValue({
        id: 'fb-1',
        status: 'OPEN',
        createdAt,
      });

      const result = await service.submitFeedback('uid-123', 'user@example.com', {
        message: '  Great app!  ',
        platform: 'android',
        appVersion: '1.0.0',
        isLaunchPromo: true,
      });

      expect(prisma.userFeedback.create).toHaveBeenCalledWith({
        data: {
          userId: 'uid-123',
          email: 'user@example.com',
          message: 'Great app!',
          platform: 'android',
          appVersion: '1.0.0',
          isLaunchPromo: true,
          status: 'OPEN',
        },
      });
      expect(result).toEqual({
        id: 'fb-1',
        status: 'OPEN',
        createdAt: createdAt.toISOString(),
      });
    });

    it('rejects empty userId with AppException', async () => {
      await expect(
        service.submitFeedback('', null, {
          message: 'Hello',
          isLaunchPromo: false,
        }),
      ).rejects.toThrow(AppException);
    });
  });

  describe('listFeedback', () => {
    it('applies status/search filters, pagination, and returns aggregate counts', async () => {
      const now = new Date('2026-12-01T11:00:00.000Z');
      prisma.userFeedback.findMany.mockResolvedValue([
        {
          id: 'fb-2',
          userId: 'uid-2',
          email: 'alice@example.com',
          message: 'Sync toggle suggestion',
          platform: 'ios',
          appVersion: '1.0.0',
          isLaunchPromo: false,
          status: 'OPEN',
          adminNote: null,
          resolvedAt: null,
          createdAt: now,
          updatedAt: now,
        },
      ]);
      prisma.userFeedback.count
        .mockResolvedValueOnce(1) // filteredTotal
        .mockResolvedValueOnce(5) // totalAll
        .mockResolvedValueOnce(3) // openCount
        .mockResolvedValueOnce(2); // resolvedCount

      const result = await service.listFeedback({
        page: 2,
        limit: 10,
        q: 'sync',
        status: 'OPEN',
      });

      expect(prisma.userFeedback.findMany).toHaveBeenCalledWith({
        where: {
          status: 'OPEN',
          OR: [
            { message: { contains: 'sync', mode: 'insensitive' } },
            { email: { contains: 'sync', mode: 'insensitive' } },
            { userId: { contains: 'sync', mode: 'insensitive' } },
            { adminNote: { contains: 'sync', mode: 'insensitive' } },
          ],
        },
        orderBy: { createdAt: 'desc' },
        skip: 10,
        take: 10,
      });

      expect(result.total).toBe(1);
      expect(result.totalPages).toBe(1);
      expect(result.counts).toEqual({ total: 5, open: 3, resolved: 2 });
      expect(result.items[0]).toMatchObject({
        id: 'fb-2',
        email: 'alice@example.com',
        status: 'OPEN',
        resolvedAt: null,
      });
    });
  });

  describe('updateFeedback', () => {
    it('sets resolvedAt when transitioning to RESOLVED and clears it when reopening to OPEN', async () => {
      const existingDate = new Date('2026-12-01T09:00:00.000Z');
      const resolvedAt = new Date('2026-12-01T12:00:00.000Z');
      prisma.userFeedback.findUnique.mockResolvedValue({ id: 'fb-1' });
      prisma.userFeedback.update.mockResolvedValueOnce({
        id: 'fb-1',
        userId: 'uid-1',
        email: 'user@example.com',
        message: 'Issue fixed?',
        platform: 'android',
        appVersion: '1.0.0',
        isLaunchPromo: true,
        status: 'RESOLVED',
        adminNote: 'Fixed in release',
        resolvedAt,
        createdAt: existingDate,
        updatedAt: resolvedAt,
      });

      const resolved = await service.updateFeedback('fb-1', {
        status: 'RESOLVED',
        adminNote: '  Fixed in release  ',
      });
      expect(prisma.userFeedback.update).toHaveBeenCalledWith({
        where: { id: 'fb-1' },
        data: {
          status: 'RESOLVED',
          resolvedAt: expect.any(Date),
          adminNote: 'Fixed in release',
        },
      });
      expect(resolved.status).toBe('RESOLVED');
      expect(resolved.resolvedAt).toBe(resolvedAt.toISOString());

      prisma.userFeedback.update.mockResolvedValueOnce({
        id: 'fb-1',
        userId: 'uid-1',
        email: 'user@example.com',
        message: 'Issue fixed?',
        platform: 'android',
        appVersion: '1.0.0',
        isLaunchPromo: true,
        status: 'OPEN',
        adminNote: null,
        resolvedAt: null,
        createdAt: existingDate,
        updatedAt: resolvedAt,
      });

      const reopened = await service.updateFeedback('fb-1', { status: 'OPEN' });
      expect(prisma.userFeedback.update).toHaveBeenLastCalledWith({
        where: { id: 'fb-1' },
        data: {
          status: 'OPEN',
          resolvedAt: null,
        },
      });
      expect(reopened.status).toBe('OPEN');
      expect(reopened.resolvedAt).toBeNull();
    });

    it('throws NotFoundException when feedback id does not exist', async () => {
      prisma.userFeedback.findUnique.mockResolvedValue(null);

      await expect(
        service.updateFeedback('missing-id', { status: 'RESOLVED' }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
