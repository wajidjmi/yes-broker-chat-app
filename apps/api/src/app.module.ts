import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { ConversationsController } from './chat/conversations.controller';
import { ConfigModule } from './config/config.module';
import { DbModule } from './db/db.module';
import { HealthController } from './health/health.controller';
import { MeController } from './users/me.controller';

@Module({
  imports: [ConfigModule, DbModule, AuthModule],
  controllers: [HealthController, MeController, ConversationsController],
})
export class AppModule {}
