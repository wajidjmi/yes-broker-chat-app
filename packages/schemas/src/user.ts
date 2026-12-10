import { z } from 'zod';
import { indianPhoneSchema } from './common';
import { USER_ROLES } from './enums';

export const requestOtpSchema = z.object({ phone: indianPhoneSchema });
export type RequestOtp = z.output<typeof requestOtpSchema>;

export const verifyOtpSchema = z.object({
  phone: indianPhoneSchema,
  otp: z.string().regex(/^\d{6}$/, 'OTP 6 digit ka hota hai'),
});
export type VerifyOtp = z.output<typeof verifyOtpSchema>;

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  role: z.enum(USER_ROLES).optional(),
  companyName: z.string().trim().max(120).optional(),
});
export type UpdateProfile = z.output<typeof updateProfileSchema>;
