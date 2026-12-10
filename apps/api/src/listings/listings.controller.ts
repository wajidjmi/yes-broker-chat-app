import {
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { AccessTokenClaims } from '@yes-broker/auth';
import { createListing, getListing, listListings, type Database } from '@yes-broker/db';
import {
  createListingSchema,
  listListingsQuerySchema,
  type CreateListing,
  type ListingDetail,
  type ListingsPage,
  type ListListingsQuery,
} from '@yes-broker/schemas';
import { z } from 'zod';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DB } from '../db/db.module';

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
  create(
    @CurrentUser() me: AccessTokenClaims,
    @Body(new ZodValidationPipe(createListingSchema)) body: CreateListing,
  ): Promise<ListingDetail> {
    return createListing(this.db, me.sub, body);
  }

  @Get(':id')
  async get(@Param('id', new ZodValidationPipe(z.uuid())) id: string): Promise<ListingDetail> {
    const listing = await getListing(this.db, id);
    if (!listing) throw new NotFoundException('Listing not found');
    return listing;
  }
}
