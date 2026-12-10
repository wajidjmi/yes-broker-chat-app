import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import { sql, type Database } from '@yes-broker/db';
import { DB } from '../db/db.module';

/** Load balancer isi endpoint se decide karta hai ki server ko traffic bhejna hai ya nahi */
@Controller('health')
export class HealthController {
  constructor(@Inject(DB) private readonly db: Database) {}

  @Get()
  async check() {
    try {
      await this.db.execute(sql`select 1`);
      return { status: 'ok', db: 'up' };
    } catch {
      throw new ServiceUnavailableException({ status: 'error', db: 'down' });
    }
  }
}
