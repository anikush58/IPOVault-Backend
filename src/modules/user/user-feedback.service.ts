import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  FeedbackListQueryDto,
  SubmitFeedbackBodyDto,
  UpdateFeedbackBodyDto,
} from './dto/user-feedback.dto';

export type FeedbackStatusType = 'OPEN' | 'RESOLVED';

@Injectable()
export class UserFeedbackService {
  private readonly logger = new Logger(UserFeedbackService.name);

  constructor(private readonly prisma: PrismaService) {}

  async submitFeedback(
    userId: string,
    email: string | null | undefined,
    dto: SubmitFeedbackBodyDto,
  ) {
    if (!userId || !userId.trim()) {
      throw new AppException(
        ErrorCode.UNAUTHORIZED,
        'Authenticated user ID is required',
        401,
      );
    }

    const cleanUid = userId.trim();
    const record = await this.prisma.userFeedback.create({
      data: {
        userId: cleanUid,
        email: email?.trim() || null,
        message: dto.message.trim(),
        platform: dto.platform?.trim() || null,
        appVersion: dto.appVersion?.trim() || null,
        isLaunchPromo: Boolean(dto.isLaunchPromo),
        status: 'OPEN',
      },
    });

    this.logger.log(
      `Received user feedback id=${record.id} uid=${cleanUid} platform=${record.platform || 'unknown'}`,
    );

    return {
      id: record.id,
      status: record.status,
      createdAt: record.createdAt.toISOString(),
    };
  }

  async listFeedback(query: FeedbackListQueryDto) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const search = (query.q || '').trim();
    const status = query.status || 'ALL';

    const where: Record<string, any> = {};
    if (status === 'OPEN' || status === 'RESOLVED') {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { message: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { userId: { contains: search, mode: 'insensitive' } },
        { adminNote: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [items, filteredTotal, totalAll, openCount, resolvedCount] =
      await Promise.all([
        this.prisma.userFeedback.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.prisma.userFeedback.count({ where }),
        this.prisma.userFeedback.count(),
        this.prisma.userFeedback.count({ where: { status: 'OPEN' } }),
        this.prisma.userFeedback.count({ where: { status: 'RESOLVED' } }),
      ]);

    const totalPages = Math.max(1, Math.ceil(filteredTotal / limit));

    return {
      items: items.map((item) => ({
        id: item.id,
        userId: item.userId,
        email: item.email,
        message: item.message,
        platform: item.platform,
        appVersion: item.appVersion,
        isLaunchPromo: item.isLaunchPromo,
        status: item.status as FeedbackStatusType,
        adminNote: item.adminNote,
        resolvedAt: item.resolvedAt ? item.resolvedAt.toISOString() : null,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      })),
      total: filteredTotal,
      page,
      limit,
      totalPages,
      counts: {
        total: totalAll,
        open: openCount,
        resolved: resolvedCount,
      },
    };
  }

  async updateFeedback(id: string, dto: UpdateFeedbackBodyDto) {
    const existing = await this.prisma.userFeedback.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(`Feedback entry ${id} not found`);
    }

    const data: Record<string, any> = {};
    if (dto.status) {
      data.status = dto.status;
      data.resolvedAt = dto.status === 'RESOLVED' ? new Date() : null;
    }
    if (typeof dto.adminNote === 'string') {
      data.adminNote = dto.adminNote.trim() || null;
    }

    const updated = await this.prisma.userFeedback.update({
      where: { id },
      data,
    });

    return {
      id: updated.id,
      userId: updated.userId,
      email: updated.email,
      message: updated.message,
      platform: updated.platform,
      appVersion: updated.appVersion,
      isLaunchPromo: updated.isLaunchPromo,
      status: updated.status as FeedbackStatusType,
      adminNote: updated.adminNote,
      resolvedAt: updated.resolvedAt ? updated.resolvedAt.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }
}
