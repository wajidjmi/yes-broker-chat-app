import { describe, expect, it } from 'vitest';
import { indianPhoneSchema } from './common';
import { verifyOtpSchema } from './user';

describe('indianPhoneSchema', () => {
  it.each(['9876543210', '+91 98765 43210', '+91-98765-43210', '09876543210', '919876543210'])(
    '"%s" ko +919876543210 mein normalize karta hai',
    (raw) => {
      expect(indianPhoneSchema.parse(raw)).toBe('+919876543210');
    },
  );

  it.each(['12345', '5876543210', '98765432101', 'abcdefghij', ''])(
    '"%s" reject karta hai',
    (raw) => {
      expect(indianPhoneSchema.safeParse(raw).success).toBe(false);
    },
  );
});

describe('verifyOtpSchema', () => {
  it('6 digit OTP chahiye', () => {
    expect(verifyOtpSchema.safeParse({ phone: '9876543210', otp: '123456' }).success).toBe(true);
    expect(verifyOtpSchema.safeParse({ phone: '9876543210', otp: '12345' }).success).toBe(false);
  });
});
