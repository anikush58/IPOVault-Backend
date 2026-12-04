import { z } from 'zod';

export const requestPasswordResetOtpSchema = z.object({
  email: z
    .string({ error: 'Email address is required' })
    .trim()
    .email('Please enter a valid email address'),
});

export const verifyPasswordResetOtpSchema = z.object({
  challengeToken: z
    .string({ error: 'Verification challenge token is missing' })
    .trim()
    .min(1, 'Verification challenge token is missing'),
  otp: z
    .string({ error: '6-digit verification code is required' })
    .trim()
    .regex(/^\d{6}$/, 'Verification code must be 6 digits'),
});

export const confirmPasswordResetSchema = z.object({
  resetToken: z
    .string({ error: 'Reset authorization token is missing' })
    .trim()
    .min(1, 'Reset authorization token is missing'),
  newPassword: z
    .string({ error: 'New password is required' })
    .min(6, 'Password must be at least 6 characters long')
    .max(128, 'Password cannot exceed 128 characters'),
});

export type RequestPasswordResetOtpDto = z.infer<
  typeof requestPasswordResetOtpSchema
>;
export type VerifyPasswordResetOtpDto = z.infer<
  typeof verifyPasswordResetOtpSchema
>;
export type ConfirmPasswordResetDto = z.infer<
  typeof confirmPasswordResetSchema
>;
