import { Global, Module } from '@nestjs/common';
import { createTokenService } from '@yes-broker/auth';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';
import { AuthController } from './auth.controller';
import { AuthGuard, TOKENS } from './auth.guard';
import { DevOtpProvider, OTP_PROVIDER } from './otp.provider';

@Global()
@Module({
  controllers: [AuthController],
  providers: [
    {
      provide: TOKENS,
      inject: [ENV],
      useFactory: (env: Env) => createTokenService(env.JWT_SECRET),
    },
    { provide: OTP_PROVIDER, useClass: DevOtpProvider },
    AuthGuard,
  ],
  exports: [TOKENS, AuthGuard],
})
export class AuthModule {}
