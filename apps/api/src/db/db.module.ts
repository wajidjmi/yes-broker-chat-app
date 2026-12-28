import { Global, Inject, Injectable, Module, OnApplicationShutdown } from '@nestjs/common';
import { createDb, type Database } from '@yes-broker/db';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';

export const DB = Symbol('DB');

@Injectable()
class DbShutdown implements OnApplicationShutdown {
  constructor(@Inject(DB) private readonly db: Database) {}

  async onApplicationShutdown() {
    await this.db.$client.end();
  }
}

@Global()
@Module({
  providers: [
    {
      provide: DB,
      inject: [ENV],
      useFactory: (env: Env) => createDb(env.DATABASE_URL, { max: env.DATABASE_POOL_MAX }),
    },
    DbShutdown,
  ],
  exports: [DB],
})
export class DbModule {}
