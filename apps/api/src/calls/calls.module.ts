import { Module } from '@nestjs/common';
import { CALL_PROVIDER, DevCallProvider } from './call.provider';
import { CallsController } from './calls.controller';

@Module({
  controllers: [CallsController],
  providers: [{ provide: CALL_PROVIDER, useClass: DevCallProvider }],
})
export class CallsModule {}
