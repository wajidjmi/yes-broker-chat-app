import { Body, Controller, HttpCode, Inject, Post, UnauthorizedException } from '@nestjs/common';
import type { TokenService } from '@yes-broker/auth';
import { toPublicUser, upsertUserByPhone, type Database } from '@yes-broker/db';
import {
  requestOtpSchema,
  verifyOtpSchema,
  type AuthResponse,
  type RequestOtp,
  type VerifyOtp,
} from '@yes-broker/schemas';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DB } from '../db/db.module';
import { RateLimit } from '../rate-limit/rate-limit';
import { RULES } from '../rate-limit/rules';
import { TOKENS } from './auth.guard';
import { OTP_PROVIDER, type OtpProvider } from './otp.provider';

@Controller('auth/otp')
export class AuthController {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(OTP_PROVIDER) private readonly otp: OtpProvider,
    @Inject(TOKENS) private readonly tokens: TokenService,
  ) {}

  @Post('request')
  @HttpCode(200)
  @RateLimit(RULES.otpRequestPhone, RULES.otpRequestIp)
  async request(@Body(new ZodValidationPipe(requestOtpSchema)) body: RequestOtp) {
    await this.otp.send(body.phone);
    return { sent: true };
  }

  @Post('verify')
  @HttpCode(200)
  @RateLimit(RULES.otpVerifyPhone, RULES.otpVerifyIp)
  async verify(
    @Body(new ZodValidationPipe(verifyOtpSchema)) body: VerifyOtp,
  ): Promise<AuthResponse> {
    if (!(await this.otp.verify(body.phone, body.otp))) {
      throw new UnauthorizedException('Incorrect OTP');
    }
    const user = await upsertUserByPhone(this.db, body.phone);
    const accessToken = await this.tokens.sign({ sub: user.id, phone: user.phone });
    return { accessToken, user: toPublicUser(user) };
  }
}
