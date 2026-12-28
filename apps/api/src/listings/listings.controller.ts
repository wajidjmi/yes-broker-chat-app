import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { AccessTokenClaims } from '@yes-broker/auth';
import {
  createListing,
  getListing,
  listListings,
  recordListingView,
  updateListing,
  updateListingStatus,
  type Database,
} from '@yes-broker/db';
import {
  createListingRequestSchema,
  listListingsQuerySchema,
  type CreateListing,
  type ListingDetail,
  type ListingsPage,
  type ListListingsQuery,
  type UpdateListingStatus,
  updateListingStatusSchema,
} from '@yes-broker/schemas';
import { z } from 'zod';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DB } from '../db/db.module';
import { RateLimit } from '../rate-limit/rate-limit';
import { RULES } from '../rate-limit/rules';

const uuidPipe = new ZodValidationPipe(z.uuid());

@Controller('listings')
@UseGuards(AuthGuard)
export class ListingsController {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Feed / search: ?category=buy&city=Gurugram&q=sector&lat=..&lng=..&cursor=.. */
  @Get()
  list(
    @Query(new ZodValidationPipe(listListingsQuerySchema)) query: ListListingsQuery,
  ): Promise<ListingsPage> {
    return listListings(this.db, query);
  }

  @Post()
  @RateLimit(RULES.postListing)
  create(
    @CurrentUser() me: AccessTokenClaims,
    @Body(new ZodValidationPipe(createListingRequestSchema)) body: CreateListing,
  ): Promise<ListingDetail> {
    return createListing(this.db, me.sub, body);
  }

  @Get(':id')
  async get(
    @CurrentUser() me: AccessTokenClaims,
    @Param('id', uuidPipe) id: string,
  ): Promise<ListingDetail> {
    const listing = await getListing(this.db, id);
    if (!listing) throw new NotFoundException('Listing not found');
    // Doosre user ne dekha → views +1 (Profile C mein dikhta hai)
    await recordListingView(this.db, id, me.sub);
    return listing;
  }

  /** Apni listing edit — poora form dobara (POST wali hi validation), photos nayi list */
  @Put(':id')
  @RateLimit(RULES.editListing)
  async update(
    @CurrentUser() me: AccessTokenClaims,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodValidationPipe(createListingRequestSchema)) body: CreateListing,
  ): Promise<ListingDetail> {
    const result = await updateListing(this.db, me.sub, id, body);
    if (result.ok) return result.listing;
    if (result.reason === 'not_found') throw new NotFoundException('Listing not found');
    throw new ForbiddenException('You can only edit your own listings');
  }

  /** Sold / Rented / wapas Live — sirf apni listing */
  @Patch(':id/status')
  @RateLimit(RULES.editListing)
  async setStatus(
    @CurrentUser() me: AccessTokenClaims,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodValidationPipe(updateListingStatusSchema)) body: UpdateListingStatus,
  ): Promise<ListingDetail> {
    const result = await updateListingStatus(this.db, me.sub, id, body.status);
    if (result.ok) return result.listing;
    if (result.reason === 'not_found') throw new NotFoundException('Listing not found');
    if (result.reason === 'forbidden')
      throw new ForbiddenException('You can only update your own listings');
    throw new BadRequestException(
      body.status === 'sold'
        ? 'This listing is only for rent — mark it as rented, not sold'
        : 'This listing is only for sale — mark it as sold, not rented',
    );
  }
}
