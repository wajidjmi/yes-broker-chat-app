import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  Inject,
  NotFoundException,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { AccessTokenClaims } from '@yes-broker/auth';
import { createReport, getListing, getMemberIds, type Database } from '@yes-broker/db';
import { createReportSchema, type CreateReport, type ReportResponse } from '@yes-broker/schemas';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DB } from '../db/db.module';
import { RateLimit } from '../rate-limit/rate-limit';
import { RULES } from '../rate-limit/rules';

const THANKS: ReportResponse = {
  message: 'Thanks for letting us know. Our team will review this and take action if needed.',
};

@Controller('reports')
@UseGuards(AuthGuard)
export class ReportsController {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Listing ya chat ke doosre member ko report karo. Team dekhti hai (docs/KT.md 7.10) */
  @Post()
  @HttpCode(201)
  @RateLimit(RULES.report)
  async create(
    @CurrentUser() me: AccessTokenClaims,
    @Body(new ZodValidationPipe(createReportSchema)) body: CreateReport,
  ): Promise<ReportResponse> {
    if (body.target === 'listing') {
      const listing = await getListing(this.db, body.listingId);
      if (!listing) throw new NotFoundException('Listing not found');
      if (listing.postedBy.id === me.sub)
        throw new BadRequestException("You can't report your own listing");
      await createReport(this.db, {
        reporterId: me.sub,
        target: 'listing',
        listingId: listing.id,
        reportedUserId: listing.postedBy.id,
        reason: body.reason,
        details: body.details,
      });
      return THANKS;
    }

    // User report sirf apni chat se — doosra member wahi jiske khilaaf report
    const members = await getMemberIds(this.db, body.conversationId);
    if (!members.includes(me.sub)) throw new ForbiddenException();
    const other = members.find((m) => m !== me.sub);
    if (!other) throw new NotFoundException('Chat not found');
    await createReport(this.db, {
      reporterId: me.sub,
      target: 'user',
      conversationId: body.conversationId,
      reportedUserId: other,
      reason: body.reason,
      details: body.details,
    });
    return THANKS;
  }
}
