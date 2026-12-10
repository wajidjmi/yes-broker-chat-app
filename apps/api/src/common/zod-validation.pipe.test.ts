import { BadRequestException } from '@nestjs/common';
import { requestOtpSchema } from '@yes-broker/schemas';
import { describe, expect, it } from 'vitest';
import { ZodValidationPipe } from './zod-validation.pipe';

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(requestOtpSchema);

  it('valid input ko parse/normalize karke deta hai', () => {
    expect(pipe.transform({ phone: '+91 98765 43210' })).toEqual({ phone: '+919876543210' });
  });

  it('invalid input pe field-wise errors ke saath 400 deta hai', () => {
    try {
      pipe.transform({ phone: '123' });
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(BadRequestException);
      const body = (err as BadRequestException).getResponse() as { issues: { path: string }[] };
      expect(body.issues[0]?.path).toBe('phone');
    }
  });
});
