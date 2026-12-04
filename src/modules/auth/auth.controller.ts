import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import { AppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  confirmPasswordResetSchema,
  requestPasswordResetOtpSchema,
  verifyPasswordResetOtpSchema,
} from './dto/password-reset.dto';
import { PasswordResetService } from './password-reset.service';

@Controller('auth/password-reset')
@Public()
export class AuthController {
  constructor(private readonly passwordResetService: PasswordResetService) {}

  @Post('request-otp')
  @HttpCode(HttpStatus.OK)
  async requestOtp(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const parsed = requestPasswordResetOtpSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        ErrorCode.VALIDATION_ERROR,
        parsed.error.issues[0]?.message || 'Invalid email address',
        400,
      );
    }
    return this.passwordResetService.requestOtp(parsed.data.email);
  }

  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const parsed = verifyPasswordResetOtpSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        ErrorCode.VALIDATION_ERROR,
        parsed.error.issues[0]?.message || 'Invalid verification code',
        400,
      );
    }
    return this.passwordResetService.verifyOtp(
      parsed.data.challengeToken,
      parsed.data.otp,
    );
  }

  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  async confirm(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const parsed = confirmPasswordResetSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        ErrorCode.VALIDATION_ERROR,
        parsed.error.issues[0]?.message || 'Invalid password reset request',
        400,
      );
    }
    return this.passwordResetService.confirmPasswordReset(
      parsed.data.resetToken,
      parsed.data.newPassword,
    );
  }
}
