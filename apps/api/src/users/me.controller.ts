import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Logger,
  NotFoundException,
  Patch,
  Put,
  UseGuards,
} from '@nestjs/common';
import type { AccessTokenClaims } from '@yes-broker/auth';
import {
  deleteAccount,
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
import { MEDIA_STORAGE, type MediaStorage } from '../media/media.storage';
import { RateLimit } from '../rate-limit/rate-limit';
import { RULES } from '../rate-limit/rules';

@Controller('me')
@UseGuards(AuthGuard)
export class MeController {
  private readonly logger = new Logger('Me');

  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(MEDIA_STORAGE) private readonly media: MediaStorage,
  ) {}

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

  /**
   * Account delete — hamesha ke liye: listings + photos, number, naam. Doosron ki chat mein bheje messages
   * rehte hain ("Deleted account"). Purana token isi waqt se 401.
   */
  @Delete()
  @HttpCode(204)
  @RateLimit(RULES.deleteAccount)
  async deleteAccount(@CurrentUser() me: AccessTokenClaims): Promise<void> {
    const { photoUrls } = await deleteAccount(this.db, me.sub);
    // DB pehle (asli delete wahi hai); file na hate to bhi account delete ho chuka — log karke aage
    await Promise.all(
      photoUrls.map((url) =>
        this.media
          .remove(url)
          .catch((err: Error) => this.logger.warn(`remove ${url}: ${err.message}`)),
      ),
    );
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
