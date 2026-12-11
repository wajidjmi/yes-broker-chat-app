import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Patch,
  Put,
  UseGuards,
} from '@nestjs/common';
import type { AccessTokenClaims } from '@yes-broker/auth';
import {
  deletePushToken,
  findUserById,
  listMyListings,
  savePushToken,
  toMyProfile,
  updateUserProfile,
  type Database,
} from '@yes-broker/db';
import {
  pushTokenSchema,
  updateProfileSchema,
  type PushTokenInput,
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

  /** Login ke baad phone ka push token — naya message aaye aur app band ho to notification */
  @Put('push-token')
  @HttpCode(204)
  async savePushToken(
    @CurrentUser() me: AccessTokenClaims,
    @Body(new ZodValidationPipe(pushTokenSchema)) body: PushTokenInput,
  ): Promise<void> {
    await savePushToken(this.db, me.sub, body.token, body.platform);
  }

  /** Logout — is phone pe ab notification nahi */
  @Delete('push-token')
  @HttpCode(204)
  async deletePushToken(
    @CurrentUser() me: AccessTokenClaims,
    @Body(new ZodValidationPipe(pushTokenSchema.pick({ token: true }))) body: { token: string },
  ): Promise<void> {
    await deletePushToken(this.db, me.sub, body.token);
  }
}
