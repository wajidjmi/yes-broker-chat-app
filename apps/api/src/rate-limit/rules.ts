import { requestOtpSchema } from '@yes-broker/schemas';
import { clientIp, type RateLimitRequest, type RateLimitRule } from './rate-limit';

// Saari limits ek jagah. Beta (50 brokers) ke hisaab se — asli broker kabhi nahi takrayega,
// script / bot turant ruk jaata hai.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Phone number ko wahi format do jo validation deta hai, taaki "98…" aur "+9198…" ek hi ginti mein aayein */
const phoneOf = (req: RateLimitRequest) => {
  const parsed = requestOtpSchema.safeParse(req.body);
  return parsed.success ? parsed.data.phone : undefined;
};
const userOf = (req: RateLimitRequest) => req.user?.sub;

const ip = clientIp;
const rule = (r: RateLimitRule) => r;

export const RULES = {
  /** Har IP pe saari API — bot / scraping. Office Wi-Fi (ek IP, kai log) ke liye kaafi upar */
  apiPerIp: rule({
    name: 'api:ip',
    limit: 600,
    windowMs: MINUTE,
    key: ip,
    message: 'Too many requests. Please try again {retry}.',
  }),
  // OTP: SMS ka paisa lagta hai + 6 digit OTP guess karna rokna hai
  otpRequestPhone: rule({
    name: 'otp-request:phone',
    limit: 5,
    windowMs: 15 * MINUTE,
    key: phoneOf,
    message: 'Too many OTP requests for this number. Please try again {retry}.',
  }),
  otpRequestIp: rule({
    name: 'otp-request:ip',
    limit: 20,
    windowMs: HOUR,
    key: ip,
    message: 'Too many OTP requests. Please try again {retry}.',
  }),
  otpVerifyPhone: rule({
    name: 'otp-verify:phone',
    limit: 10,
    windowMs: 15 * MINUTE,
    key: phoneOf,
    message: 'Too many attempts. Please request a new OTP {retry}.',
  }),
  otpVerifyIp: rule({
    name: 'otp-verify:ip',
    limit: 50,
    windowMs: HOUR,
    key: ip,
    message: 'Too many attempts. Please try again {retry}.',
  }),
  upload: rule({
    name: 'upload:user',
    limit: 200,
    windowMs: HOUR,
    key: userOf,
    message: 'Too many photo uploads. Please try again {retry}.',
  }),
  postListing: rule({
    name: 'listing-post:user',
    limit: 30,
    windowMs: DAY,
    key: userOf,
    message: "You've posted a lot of listings today. Please try again {retry}.",
  }),
  editListing: rule({
    name: 'listing-edit:user',
    limit: 120,
    windowMs: HOUR,
    key: userOf,
    message: 'Too many changes. Please try again {retry}.',
  }),
  report: rule({
    name: 'report:user',
    limit: 20,
    windowMs: DAY,
    key: userOf,
    message: "You've sent a lot of reports today. Please try again {retry}.",
  }),
  deleteAccount: rule({
    name: 'delete-account:user',
    limit: 5,
    windowMs: HOUR,
    key: userOf,
    message: 'Too many attempts. Please try again {retry}.',
  }),
  startChat: rule({
    name: 'chat-start:user',
    limit: 60,
    windowMs: HOUR,
    key: userOf,
    message: "You've started a lot of chats. Please try again {retry}.",
  }),
};
