import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { CallsModule } from './calls/calls.module';
import { ConversationsController } from './chat/conversations.controller';
import { ConfigModule } from './config/config.module';
import { DbModule } from './db/db.module';
import { HealthController } from './health/health.controller';
import { ListingsController } from './listings/listings.controller';
import { MediaModule } from './media/media.module';
import { RateLimitModule } from './rate-limit/rate-limit';
import { ReportsController } from './reports/reports.controller';
import { MeController } from './users/me.controller';

@Module({
  imports: [ConfigModule, DbModule, RateLimitModule, AuthModule, MediaModule, CallsModule],
  controllers: [
    HealthController,
    MeController,
    ConversationsController,
    ListingsController,
    ReportsController,
  ],
})
export class AppModule {}
