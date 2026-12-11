import path from 'node:path';
import { Module } from '@nestjs/common';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';
import { MediaController } from './media.controller';
import { LocalDiskMediaStorage, MEDIA_STORAGE } from './media.storage';

@Module({
  controllers: [MediaController],
  providers: [
    {
      provide: MEDIA_STORAGE,
      inject: [ENV],
      useFactory: (env: Env) => new LocalDiskMediaStorage(path.resolve(env.UPLOAD_DIR)),
    },
  ],
  exports: [MEDIA_STORAGE],
})
export class MediaModule {}
