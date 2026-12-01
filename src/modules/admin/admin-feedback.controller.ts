import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query, UseGuards } from '@nestjs/common';
import { AdminGuard } from './admin.guard';
import { UserFeedbackService } from '../user/user-feedback.service';
import {
  feedbackListQuerySchema,
  updateFeedbackBodySchema,
} from '../user/dto/user-feedback.dto';

@Controller('admin/feedback')
@UseGuards(AdminGuard)
export class AdminFeedbackController {
  constructor(private readonly userFeedbackService: UserFeedbackService) {}

  @Get()
  async listFeedback(@Query() query: Record<string, unknown>) {
    const validated = feedbackListQuerySchema.parse(query);
    return this.userFeedbackService.listFeedback(validated);
  }

  @Patch(':id')
  async updateFeedback(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: Record<string, unknown>,
  ) {
    const validated = updateFeedbackBodySchema.parse(body);
    return this.userFeedbackService.updateFeedback(id, validated);
  }
}
