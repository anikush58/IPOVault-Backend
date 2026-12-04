import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from 'crypto';
import { AppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { Env } from '../../config/env';
import { RedisService } from '../../redis/redis.service';
import { EmailDeliveryService } from '../email/email-delivery.service';
import { maskEmailForDisplay } from '../email/email.util';
import { FirebaseAuthService } from './firebase-auth.service';

interface ChallengeTokenPayload {
  type: 'pw_reset_challenge';
  jti: string;
  email: string;
  exp: number;
}

interface ResetConfirmTokenPayload {
  type: 'pw_reset_confirm';
  jti: string;
  uid: string;
  email: string;
  exp: number;
}

interface StoredOtpChallenge {
  jti: string;
  uid: string | null;
  email: string;
  otpHash: string;
  attempts: number;
  maxAttempts: number;
  verified: boolean;
  consumed: boolean;
  expiresAt: number;
}

const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const RESET_CONFIRM_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_SECONDS = 45;
const MIN_REQUEST_INTERVAL_MS = 30 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 5;
const MAX_OTP_ATTEMPTS = 5;

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);
  private readonly localChallenges = new Map<string, StoredOtpChallenge>();
  private readonly requestRateLimits = new Map<string, number[]>();
  private readonly ephemeralDevSecret = randomBytes(32).toString('hex');

  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly firebaseAuthService: FirebaseAuthService,
    private readonly emailDeliveryService: EmailDeliveryService,
    @Optional() private readonly redisService?: RedisService,
  ) {}

  private getSigningSecret(): string {
    const candidate =
      process.env.PASSWORD_RESET_TOKEN_SECRET?.trim() ||
      this.config
        .get('ACCOUNT_DELETION_TOKEN_SECRET', { infer: true })
        ?.trim() ||
      this.config.get('ALLOTMENT_ENCRYPTION_SECRET', { infer: true })?.trim() ||
      this.config.get('CONSOLE_SESSION_SECRET', { infer: true })?.trim();

    if (candidate && candidate.length >= 32) {
      return candidate;
    }

    const nodeEnv =
      this.config.get('NODE_ENV', { infer: true }) || 'development';
    if (nodeEnv === 'production') {
      throw new AppException(
        ErrorCode.INTERNAL_ERROR,
        'Password reset signing secret must be configured in production.',
        500,
      );
    }

    return candidate && candidate.length >= 16
      ? candidate
      : this.ephemeralDevSecret;
  }

  private signPayload<T extends object>(payload: T): string {
    const body = Buffer.from(JSON.stringify(payload), 'utf8').toString(
      'base64url',
    );
    const sig = createHmac('sha256', this.getSigningSecret())
      .update(body)
      .digest('base64url');
    return `${body}.${sig}`;
  }

  private verifySignedToken<T extends { exp?: number }>(token: string): T {
    if (!token || typeof token !== 'string' || !token.includes('.')) {
      throw new AppException(
        ErrorCode.UNAUTHORIZED,
        'Invalid or malformed verification token. Please request a new code.',
        401,
      );
    }

    const parts = token.trim().split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new AppException(
        ErrorCode.UNAUTHORIZED,
        'Invalid verification token format. Please request a new code.',
        401,
      );
    }

    const [body, sig] = parts;
    const expectedSig = createHmac('sha256', this.getSigningSecret())
      .update(body)
      .digest('base64url');

    const sigBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (
      sigBuf.length !== expectedBuf.length ||
      !timingSafeEqual(sigBuf, expectedBuf)
    ) {
      throw new AppException(
        ErrorCode.UNAUTHORIZED,
        'Verification token signature is invalid. Please request a new code.',
        401,
      );
    }

    let decoded: T;
    try {
      decoded = JSON.parse(
        Buffer.from(body, 'base64url').toString('utf8'),
      ) as T;
    } catch {
      throw new AppException(
        ErrorCode.UNAUTHORIZED,
        'Corrupted verification token. Please request a new code.',
        401,
      );
    }

    if (!decoded.exp || Date.now() > decoded.exp) {
      throw new AppException(
        ErrorCode.UNAUTHORIZED,
        'Your verification session has expired. Please request a new code.',
        401,
      );
    }

    return decoded;
  }

  private hashOtp(jti: string, otp: string): string {
    return createHash('sha256')
      .update(`${jti}:${otp}:${this.getSigningSecret()}`)
      .digest('hex');
  }

  private getRedisKey(jti: string): string {
    return `pw-reset:challenge:${jti}`;
  }

  private pruneLocalStores(now: number): void {
    for (const [key, entry] of this.localChallenges.entries()) {
      if (entry.expiresAt <= now) {
        this.localChallenges.delete(key);
      }
    }
    for (const [email, timestamps] of this.requestRateLimits.entries()) {
      const fresh = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
      if (fresh.length === 0) {
        this.requestRateLimits.delete(email);
      } else {
        this.requestRateLimits.set(email, fresh);
      }
    }
  }

  private async saveChallenge(challenge: StoredOtpChallenge): Promise<void> {
    const ttlMs = Math.max(1000, challenge.expiresAt - Date.now());
    this.localChallenges.set(challenge.jti, { ...challenge });
    if (this.redisService) {
      await this.redisService.setJson(
        this.getRedisKey(challenge.jti),
        challenge,
        ttlMs,
      );
    }
  }

  private async loadChallenge(jti: string): Promise<StoredOtpChallenge | null> {
    if (this.redisService) {
      const fromRedis = await this.redisService.getJson<StoredOtpChallenge>(
        this.getRedisKey(jti),
      );
      if (fromRedis) {
        return fromRedis;
      }
    }
    return this.localChallenges.get(jti) ?? null;
  }

  private enforceEmailRateLimit(cleanEmail: string): void {
    const now = Date.now();
    this.pruneLocalStores(now);

    const history = (this.requestRateLimits.get(cleanEmail) || []).filter(
      (ts) => now - ts < RATE_LIMIT_WINDOW_MS,
    );

    const lastSentAt = history[history.length - 1];
    if (lastSentAt && now - lastSentAt < MIN_REQUEST_INTERVAL_MS) {
      const waitSec = Math.ceil(
        (MIN_REQUEST_INTERVAL_MS - (now - lastSentAt)) / 1000,
      );
      throw new AppException(
        ErrorCode.TOO_MANY_REQUESTS,
        `Please wait ${waitSec}s before requesting another verification code.`,
        429,
      );
    }

    if (history.length >= MAX_REQUESTS_PER_WINDOW) {
      throw new AppException(
        ErrorCode.TOO_MANY_REQUESTS,
        'Too many password reset requests. Please try again in 15 minutes.',
        429,
      );
    }

    history.push(now);
    this.requestRateLimits.set(cleanEmail, history);
  }

  async requestOtp(rawEmail: string): Promise<{
    sent: boolean;
    expiresInSeconds: number;
    cooldownSeconds: number;
    challengeToken: string;
  }> {
    const cleanEmail = rawEmail.trim().toLowerCase();
    this.enforceEmailRateLimit(cleanEmail);

    const maskedEmail = maskEmailForDisplay(cleanEmail);
    const user = await this.firebaseAuthService.getUserByEmail(cleanEmail);

    const jti = randomUUID();
    const expiresAt = Date.now() + OTP_EXPIRY_MS;

    if (!user) {
      // Anti-enumeration: store a non-matchable placeholder challenge and return uniform response
      await this.saveChallenge({
        jti,
        uid: null,
        email: cleanEmail,
        otpHash: randomBytes(32).toString('hex'),
        attempts: 0,
        maxAttempts: MAX_OTP_ATTEMPTS,
        verified: false,
        consumed: false,
        expiresAt,
      });

      this.logger.log(
        `Password reset OTP requested for unregistered email ${maskedEmail}; returning uniform response.`,
      );
    } else {
      const otpCode = randomInt(0, 1_000_000).toString().padStart(6, '0');
      await this.saveChallenge({
        jti,
        uid: user.uid,
        email: cleanEmail,
        otpHash: this.hashOtp(jti, otpCode),
        attempts: 0,
        maxAttempts: MAX_OTP_ATTEMPTS,
        verified: false,
        consumed: false,
        expiresAt,
      });

      await this.emailDeliveryService.sendPasswordResetOtp(
        cleanEmail,
        otpCode,
        Math.round(OTP_EXPIRY_MS / 60_000),
      );
    }

    const challengeToken = this.signPayload<ChallengeTokenPayload>({
      type: 'pw_reset_challenge',
      jti,
      email: cleanEmail,
      exp: expiresAt,
    });

    return {
      sent: true,
      expiresInSeconds: Math.round(OTP_EXPIRY_MS / 1000),
      cooldownSeconds: RESEND_COOLDOWN_SECONDS,
      challengeToken,
    };
  }

  async verifyOtp(
    challengeToken: string,
    otp: string,
  ): Promise<{
    verified: boolean;
    email: string;
    resetToken: string;
    expiresInSeconds: number;
  }> {
    const payload =
      this.verifySignedToken<ChallengeTokenPayload>(challengeToken);
    if (payload.type !== 'pw_reset_challenge') {
      throw new AppException(
        ErrorCode.UNAUTHORIZED,
        'Invalid challenge token type. Please request a new code.',
        401,
      );
    }

    const challenge = await this.loadChallenge(payload.jti);
    if (!challenge || Date.now() > challenge.expiresAt) {
      throw new AppException(
        ErrorCode.UNAUTHORIZED,
        'Your verification code has expired. Please request a new code.',
        401,
      );
    }

    if (challenge.consumed) {
      throw new AppException(
        ErrorCode.UNAUTHORIZED,
        'This verification code has already been used. Please request a new code.',
        401,
      );
    }

    if (challenge.attempts >= challenge.maxAttempts) {
      throw new AppException(
        ErrorCode.TOO_MANY_REQUESTS,
        'Maximum verification attempts reached. Please request a new code.',
        429,
      );
    }

    const cleanOtp = otp.trim();
    const candidateHash = this.hashOtp(challenge.jti, cleanOtp);
    const candidateBuf = Buffer.from(candidateHash, 'utf8');
    const storedBuf = Buffer.from(challenge.otpHash, 'utf8');

    const matches =
      challenge.uid !== null &&
      candidateBuf.length === storedBuf.length &&
      timingSafeEqual(candidateBuf, storedBuf);

    if (!matches) {
      const nextAttempts = challenge.attempts + 1;
      challenge.attempts = nextAttempts;
      await this.saveChallenge(challenge);

      const remaining = Math.max(0, challenge.maxAttempts - nextAttempts);
      if (remaining === 0) {
        throw new AppException(
          ErrorCode.TOO_MANY_REQUESTS,
          'Maximum verification attempts reached. Please request a new code.',
          429,
        );
      }

      throw new AppException(
        ErrorCode.VALIDATION_ERROR,
        `Incorrect verification code. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} remaining.`,
        400,
      );
    }

    challenge.verified = true;
    const resetExpiresAt = Date.now() + RESET_CONFIRM_EXPIRY_MS;
    challenge.expiresAt = Math.max(challenge.expiresAt, resetExpiresAt);
    await this.saveChallenge(challenge);

    const resetToken = this.signPayload<ResetConfirmTokenPayload>({
      type: 'pw_reset_confirm',
      jti: challenge.jti,
      uid: challenge.uid as string,
      email: challenge.email,
      exp: resetExpiresAt,
    });

    return {
      verified: true,
      email: challenge.email,
      resetToken,
      expiresInSeconds: Math.round(RESET_CONFIRM_EXPIRY_MS / 1000),
    };
  }

  async confirmPasswordReset(
    resetToken: string,
    newPassword: string,
  ): Promise<{ success: boolean; email: string }> {
    const payload =
      this.verifySignedToken<ResetConfirmTokenPayload>(resetToken);
    if (payload.type !== 'pw_reset_confirm' || !payload.uid) {
      throw new AppException(
        ErrorCode.UNAUTHORIZED,
        'Invalid password reset authorization. Please verify your code again.',
        401,
      );
    }

    const challenge = await this.loadChallenge(payload.jti);
    if (!challenge || !challenge.verified || challenge.consumed) {
      throw new AppException(
        ErrorCode.UNAUTHORIZED,
        'This password reset session has expired or was already used. Please request a new code.',
        401,
      );
    }

    // Mark consumed before calling Firebase Admin to block concurrent replay attacks
    challenge.consumed = true;
    await this.saveChallenge(challenge);

    try {
      await this.firebaseAuthService.updateUserPassword(
        payload.uid,
        newPassword,
      );
    } catch (err) {
      // Allow retry if Firebase failed due to validation or transient error
      challenge.consumed = false;
      await this.saveChallenge(challenge);
      throw err;
    }

    this.logger.log(
      `Password reset completed successfully for ${maskEmailForDisplay(payload.email)}.`,
    );

    return {
      success: true,
      email: payload.email,
    };
  }
}
