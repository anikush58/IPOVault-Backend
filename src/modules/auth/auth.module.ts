import { Global, Module } from '@nestjs/common';
import { EmailModule } from '../email/email.module';
import { FirebaseAuthService } from './firebase-auth.service';
import { FirebaseAuthGuard } from '../../common/guards/firebase-auth.guard';
import { PasswordResetService } from './password-reset.service';
import { AuthController } from './auth.controller';

@Global()
@Module({
  imports: [EmailModule],
  controllers: [AuthController],
  providers: [FirebaseAuthService, FirebaseAuthGuard, PasswordResetService],
  exports: [FirebaseAuthService, FirebaseAuthGuard, PasswordResetService],
})
export class AuthModule {}
