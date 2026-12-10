import { Body, Controller, Get, Inject, NotFoundException, Patch, UseGuards } from '@nestjs/common';
import type { AccessTokenClaims } from '@yes-broker/auth';
import {
  findUserById,
  listMyListings,
  toMyProfile,
  updateUserProfile,
  type Database,
} from '@yes-broker/db';
import {
  updateProfileSchema,
  type MyListing,
  type MyProfile,
  type UpdateProfile,
} from '@yes-broker/schemas';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DB } from '../db/db.module';

@Controller('me')
@UseGuards(AuthGuard)
export class MeController {
  constructor(@Inject(DB) private readonly db: Database) {}

  @Get()
  async get(@CurrentUser() me: AccessTokenClaims): Promise<MyProfile> {
    const user = await findUserById(this.db, me.sub);
    if (!user) throw new NotFoundException();
    return toMyProfile(user);
  }

  @Patch()
  async update(
    @CurrentUser() me: AccessTokenClaims,
    @Body(new ZodValidationPipe(updateProfileSchema)) body: UpdateProfile,
  ): Promise<MyProfile> {
    const user = await updateUserProfile(this.db, me.sub, body);
    if (!user) throw new NotFoundException();
    return toMyProfile(user);
  }

  /** Profile C: meri listings (Live + Sold/Rented), views aur leads ke saath */
  @Get('listings')
  listings(@CurrentUser() me: AccessTokenClaims): Promise<MyListing[]> {
    return listMyListings(this.db, me.sub);
  }
}
