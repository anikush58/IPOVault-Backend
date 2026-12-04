import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'staging', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().max(65535).default(3000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace'])
    .default('info'),
  CORS_ORIGINS: z.string().min(1).default('http://localhost:3000'),
  DATABASE_URL: z
    .string()
    .min(1)
    .refine(
      (value) =>
        value.startsWith('postgresql://') || value.startsWith('postgres://'),
      { message: 'must be a PostgreSQL connection URL' },
    ),
  NSE_IPO_ENDPOINT: z.string().url().optional(),
  SEBI_IPO_ENDPOINT: z.string().url().optional(),
  SEBI_MAX_PDF_SIZE_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(50_000_000),
  SEBI_INTER_REQUEST_DELAY_MS: z.coerce.number().int().min(0).default(0),
  SEBI_START_PAGE: z.coerce.number().int().positive().default(1),
  SEBI_MAX_PAGES: z.coerce.number().int().positive().default(1),
  ENABLE_DATA_CONSOLE: z.coerce.boolean().optional().default(true),
  NOTIFICATION_WORKER_ENABLED: z.coerce.boolean().optional().default(true),
  NOTIFICATION_WORKER_BATCH_SIZE: z.coerce
    .number()
    .int()
    .positive()
    .default(50),
  NOTIFICATION_WORKER_INTERVAL_MS: z.coerce
    .number()
    .int()
    .min(100)
    .default(10_000),
  NOTIFICATION_WORKER_STALE_LEASE_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .default(300_000),
  DISCOVERY_SCHEDULER_ENABLED: z.coerce.boolean().optional().default(false),
  DISCOVERY_SCHEDULER_INTERVAL_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .default(21_600_000),
  DISCOVERY_SCHEDULER_INITIAL_DELAY_MS: z.coerce
    .number()
    .int()
    .min(0)
    .default(0),
  ADMIN_API_KEY: z.string().optional(),
  CONSOLE_ADMIN_USERNAME: z.string().optional().default('admin'),
  CONSOLE_ADMIN_PASSWORD: z.string().optional(),
  CONSOLE_SESSION_SECRET: z.string().optional(),
  BROKER_TOKEN_ENCRYPTION_SECRET: z.string().optional(),
  UPSTOX_API_KEY: z.string().optional(),
  UPSTOX_API_SECRET: z.string().optional(),
  UPSTOX_REDIRECT_URI: z
    .string()
    .optional()
    .default(
      'https://api.getipovault.in/api/v1/broker-accounts/connect/upstox/callback',
    ),
  UPSTOX_BASE_URL: z.string().optional().default('https://api.upstox.com/v2'),
  DHAN_API_KEY: z.string().optional(),
  DHAN_API_SECRET: z.string().optional(),
  DHAN_REDIRECT_URI: z
    .string()
    .optional()
    .default(
      'https://api.getipovault.in/api/v1/broker-accounts/connect/dhan/callback',
    ),
  DHAN_BASE_URL: z.string().optional().default('https://api.dhan.co/v2'),
  DHAN_AUTH_BASE_URL: z.string().optional().default('https://auth.dhan.co'),
  FYERS_APP_ID: z.string().optional(),
  FYERS_SECRET_KEY: z.string().optional(),
  FYERS_REDIRECT_URI: z
    .string()
    .optional()
    .default(
      'https://api.getipovault.in/api/v1/broker-accounts/connect/fyers/callback',
    ),
  FYERS_BASE_URL: z
    .string()
    .optional()
    .default('https://api-t1.fyers.in/api/v3'),
  ZERODHA_API_KEY: z.string().optional(),
  ZERODHA_API_SECRET: z.string().optional(),
  ZERODHA_REDIRECT_URI: z.string().optional(),
  ZERODHA_BASE_URL: z.string().optional().default('https://api.kite.trade'),
  ZERODHA_LOGIN_URL: z
    .string()
    .optional()
    .default('https://kite.zerodha.com/connect/login'),
  GROWW_API_KEY: z.string().optional(),
  GROWW_API_SECRET: z.string().optional(),
  GROWW_REDIRECT_URI: z.string().optional(),
  GROWW_BASE_URL: z
    .string()
    .optional()
    .default('https://api.groww.in/v1'),
  GROWW_AUTH_BASE_URL: z
    .string()
    .optional()
    .default('https://groww.in/oauth'),
  BROKER_SYNC_SCHEDULER_ENABLED: z.coerce.boolean().optional().default(false),
  BROKER_SYNC_SCHEDULER_INTERVAL_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .default(60_000),
  /** IPO Guru v2 API key — 10 req/day, 1 req/min. */
  IPOGURU_API_KEY: z.string().optional(),
  IPOGURU_SCHEDULER_ENABLED: z.coerce.boolean().optional().default(true),
  IPOGURU_SCHEDULER_INTERVAL_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .default(15_000),
  /** AI Missing-field enrichment API keys */
  GEMINI_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  /** Allotment encryption & hash secrets */
  ALLOTMENT_ENCRYPTION_SECRET: z
    .string()
    .min(32, 'ALLOTMENT_ENCRYPTION_SECRET must be at least 32 characters')
    .optional(),
  ALLOTMENT_HASH_SECRET: z
    .string()
    .min(16, 'ALLOTMENT_HASH_SECRET must be at least 16 characters')
    .optional(),
  ACCOUNT_DELETION_TOKEN_SECRET: z
    .string()
    .min(32, 'ACCOUNT_DELETION_TOKEN_SECRET must be at least 32 characters')
    .optional(),
  /** Resend Email Delivery for Account Deletion & Notifications */
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z
    .string()
    .min(1)
    .default('IPOVault Security <noreply@getipovault.in>'),
  PUBLIC_APP_URL: z
    .string()
    .url()
    .default('https://getipovault.in'),
  /** Firebase Admin Authentication */
  FIREBASE_PROJECT_ID: z.string().optional(),
  FIREBASE_CLIENT_EMAIL: z.string().optional(),
  FIREBASE_PRIVATE_KEY: z.string().optional(),
  /** Redis & BullMQ Allotment Scaling */
  REDIS_URL: z
    .string()
    .optional()
    .refine(
      (value) =>
        !value ||
        value.startsWith('redis://') ||
        value.startsWith('rediss://'),
      { message: 'must be a Redis connection URL (redis:// or rediss://)' },
    ),
  REDIS_KEY_PREFIX: z.string().optional().default('ipovault:'),
  ALLOTMENT_QUEUE_ENABLED: z.coerce.boolean().optional().default(true),
  ALLOTMENT_RESULT_CACHE_TTL_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(900_000),
  ALLOTMENT_NOT_FOUND_CACHE_TTL_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(120_000),
  ALLOTMENT_PROXY_URLS: z.string().optional(),
  ALLOTMENT_PROXY_URL: z.string().optional(),
  ALLOTMENT_RATE_LIMIT_MAX_RETRIES: z.coerce
    .number()
    .int()
    .min(0)
    .max(10)
    .default(4),
  ALLOTMENT_RATE_LIMIT_BACKOFF_BASE_MS: z.coerce
    .number()
    .int()
    .min(100)
    .default(3000),
  ALLOTMENT_WAVE2_STAGGER_WINDOW_MS: z.coerce
    .number()
    .int()
    .min(0)
    .default(600_000),
  ALLOTMENT_WAVE2_INITIAL_DELAY_MS: z.coerce
    .number()
    .int()
    .min(0)
    .default(30_000),
  ALLOTMENT_WAVE2_BATCH_SIZE: z.coerce
    .number()
    .int()
    .positive()
    .default(25),
})
.superRefine((val, ctx) => {
  if (val.NODE_ENV === 'production' && !val.CONSOLE_SESSION_SECRET) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['CONSOLE_SESSION_SECRET'],
      message: 'CONSOLE_SESSION_SECRET is required in production environment',
    });
  }
  if (val.NODE_ENV === 'production' && !val.BROKER_TOKEN_ENCRYPTION_SECRET) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['BROKER_TOKEN_ENCRYPTION_SECRET'],
      message:
        'BROKER_TOKEN_ENCRYPTION_SECRET is required in production environment',
    });
  }
  if (val.NODE_ENV !== 'test') {
    if (!val.ALLOTMENT_ENCRYPTION_SECRET || val.ALLOTMENT_ENCRYPTION_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ALLOTMENT_ENCRYPTION_SECRET'],
        message:
          'ALLOTMENT_ENCRYPTION_SECRET is required and must be at least 32 characters',
      });
    }
    if (!val.ALLOTMENT_HASH_SECRET || val.ALLOTMENT_HASH_SECRET.length < 16) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ALLOTMENT_HASH_SECRET'],
        message:
          'ALLOTMENT_HASH_SECRET is required and must be at least 16 characters',
      });
    }
  }
  if (val.NODE_ENV === 'production') {
    if (!val.ACCOUNT_DELETION_TOKEN_SECRET || val.ACCOUNT_DELETION_TOKEN_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ACCOUNT_DELETION_TOKEN_SECRET'],
        message:
          'ACCOUNT_DELETION_TOKEN_SECRET is required and must be at least 32 characters in production environment',
      });
    }
    if (!val.RESEND_API_KEY || val.RESEND_API_KEY.trim().length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['RESEND_API_KEY'],
        message:
          'RESEND_API_KEY is required in production environment for account deletion emails',
      });
    }
  }
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(
  config: Record<string, unknown> = process.env,
): Env {
  const result = envSchema.safeParse(config);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');

    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  return result.data;
}
