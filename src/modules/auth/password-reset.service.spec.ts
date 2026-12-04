import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PasswordResetService } from './password-reset.service';
import { FirebaseAuthService } from './firebase-auth.service';
import { EmailDeliveryService } from '../email/email-delivery.service';
import { AppException } from '../../common/errors/app.exception';

describe('PasswordResetService', () => {
  let service: PasswordResetService;
  let firebaseAuthMock: jest.Mocked<
    Pick<FirebaseAuthService, 'getUserByEmail' | 'updateUserPassword'>
  >;
  let emailDeliveryMock: jest.Mocked<
    Pick<EmailDeliveryService, 'sendPasswordResetOtp'>
  >;
  let capturedOtp: string | null;

  beforeEach(async () => {
    capturedOtp = null;

    firebaseAuthMock = {
      getUserByEmail: jest.fn(async (email: string) => {
        if (email === 'investor@ipovault.in') {
          return {
            uid: 'uid-investor-1',
            email: 'investor@ipovault.in',
            displayName: 'Investor',
          };
        }
        return null;
      }),
      updateUserPassword: jest.fn<Promise<void>, [string, string]>(
        async () => undefined,
      ),
    };

    emailDeliveryMock = {
      sendPasswordResetOtp: jest.fn(async (_email: string, otp: string) => {
        capturedOtp = otp;
        return { id: 'msg-otp-1' };
      }),
    };

    const configMock = {
      get: jest.fn((key: string) => {
        if (key === 'NODE_ENV') return 'test';
        if (key === 'ACCOUNT_DELETION_TOKEN_SECRET') {
          return 'test_secret_key_for_password_reset_signing_at_least_32_bytes';
        }
        return undefined;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PasswordResetService,
        { provide: ConfigService, useValue: configMock },
        { provide: FirebaseAuthService, useValue: firebaseAuthMock },
        { provide: EmailDeliveryService, useValue: emailDeliveryMock },
      ],
    }).compile();

    service = module.get<PasswordResetService>(PasswordResetService);
  });

  it('sends 6-digit OTP, verifies code, updates Firebase password, and blocks replay', async () => {
    const reqRes = await service.requestOtp('investor@ipovault.in');
    expect(reqRes.sent).toBe(true);
    expect(reqRes.expiresInSeconds).toBe(300);
    expect(reqRes.challengeToken).toBeTruthy();
    expect(emailDeliveryMock.sendPasswordResetOtp).toHaveBeenCalledTimes(1);
    expect(capturedOtp).toMatch(/^\d{6}$/);

    const verifyRes = await service.verifyOtp(
      reqRes.challengeToken,
      capturedOtp!,
    );
    expect(verifyRes.verified).toBe(true);
    expect(verifyRes.email).toBe('investor@ipovault.in');
    expect(verifyRes.resetToken).toBeTruthy();

    const confirmRes = await service.confirmPasswordReset(
      verifyRes.resetToken,
      'StrongPass!2026',
    );
    expect(confirmRes).toEqual({
      success: true,
      email: 'investor@ipovault.in',
    });
    expect(firebaseAuthMock.updateUserPassword).toHaveBeenCalledWith(
      'uid-investor-1',
      'StrongPass!2026',
    );

    // Replay attempts must fail
    await expect(
      service.confirmPasswordReset(verifyRes.resetToken, 'AnotherPass!2026'),
    ).rejects.toThrow(AppException);
    await expect(
      service.verifyOtp(reqRes.challengeToken, capturedOtp!),
    ).rejects.toThrow(AppException);
  });

  it('returns uniform challenge without sending email for unknown accounts', async () => {
    const reqRes = await service.requestOtp('unknown@example.com');
    expect(reqRes.sent).toBe(true);
    expect(reqRes.challengeToken).toBeTruthy();
    expect(emailDeliveryMock.sendPasswordResetOtp).not.toHaveBeenCalled();

    await expect(
      service.verifyOtp(reqRes.challengeToken, '123456'),
    ).rejects.toThrow(AppException);
  });

  it('locks OTP challenge after 5 failed verification attempts', async () => {
    const reqRes = await service.requestOtp('investor@ipovault.in');
    const wrongOtp = capturedOtp === '000000' ? '999999' : '000000';

    for (let i = 0; i < 4; i++) {
      await expect(
        service.verifyOtp(reqRes.challengeToken, wrongOtp),
      ).rejects.toThrow(/attempts? remaining/);
    }

    await expect(
      service.verifyOtp(reqRes.challengeToken, wrongOtp),
    ).rejects.toThrow(/Maximum verification attempts reached/);

    // Even the real OTP must fail once locked
    await expect(
      service.verifyOtp(reqRes.challengeToken, capturedOtp!),
    ).rejects.toThrow(/Maximum verification attempts reached/);
  });

  it('enforces cooldown between consecutive OTP requests for the same email', async () => {
    await service.requestOtp('investor@ipovault.in');
    await expect(service.requestOtp('investor@ipovault.in')).rejects.toThrow(
      /Please wait/,
    );
  });
});
