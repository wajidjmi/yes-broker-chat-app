import { Body, Controller, Get, Inject, NotFoundException, Patch, UseGuards } from '@nestjs/common';
import type { AccessTokenClaims } from '@yes-broker/auth';
import { findUserById, toPublicUser, updateUserProfile, type Database } from '@yes-broker/db';
import { updateProfileSchema, type PublicUser, type UpdateProfile } from '@yes-broker/schemas';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DB } from '../db/db.module';

@Controller('me')
@UseGuards(AuthGuard)
export class MeController {
  constructor(@Inject(DB) private readonly db: Database) {}

  @Get()
  async get(@CurrentUser() me: AccessTokenClaims): Promise<PublicUser> {
    const user = await findUserById(this.db, me.sub);
    if (!user) throw new NotFoundException();
    return toPublicUser(user);
  }

  @Patch()
  async update(
    @CurrentUser() me: AccessTokenClaims,
    @Body(new ZodValidationPipe(updateProfileSchema)) body: UpdateProfile,
  ): Promise<PublicUser> {
    const user = await updateUserProfile(this.db, me.sub, body);
    if (!user) throw new NotFoundException();
    return toPublicUser(user);
  }
}
