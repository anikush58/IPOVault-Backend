import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Env } from '../../config/env';
import { AdminGuard } from './admin.guard';
import { UserFeedbackService } from '../user/user-feedback.service';
import {
  feedbackListQuerySchema,
  updateFeedbackBodySchema,
} from '../user/dto/user-feedback.dto';

@Controller('admin/feedback')
@UseGuards(AdminGuard)
export class AdminFeedbackController {
  constructor(
    private readonly userFeedbackService: UserFeedbackService,
    private readonly configService: ConfigService<Env, true>,
  ) {}

  private assertFailClosedInProduction(): void {
    const nodeEnv = this.configService.get('NODE_ENV', { infer: true });
    const adminKey = this.configService.get('ADMIN_API_KEY', { infer: true });
    if (nodeEnv === 'production' && !adminKey) {
      throw new UnauthorizedException('Admin API key is not configured for production access');
    }
  }

  @Get()
  async listFeedback(@Query() query: Record<string, unknown>) {
    this.assertFailClosedInProduction();
    const validated = feedbackListQuerySchema.parse(query);
    return this.userFeedbackService.listFeedback(validated);
  }

  @Patch(':id')
  async updateFeedback(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: Record<string, unknown>,
  ) {
    this.assertFailClosedInProduction();
    const validated = updateFeedbackBodySchema.parse(body);
    return this.userFeedbackService.updateFeedback(id, validated);
  }
}
