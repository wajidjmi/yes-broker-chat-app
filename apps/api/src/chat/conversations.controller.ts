import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Inject,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { AccessTokenClaims } from '@yes-broker/auth';
import {
  getConversationSummary,
  getListing,
  getMemberIds,
  getOrCreateDirectConversation,
  listConversations,
  listMessages,
  upsertUserByPhone,
  type Database,
} from '@yes-broker/db';
import {
  listMessagesQuerySchema,
  startConversationSchema,
  type ChatMessage,
  type ConversationSummary,
  type ListMessagesQuery,
  type StartConversation,
} from '@yes-broker/schemas';
import { z } from 'zod';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DB } from '../db/db.module';
import { RateLimit } from '../rate-limit/rate-limit';
import { RULES } from '../rate-limit/rules';

const uuidPipe = new ZodValidationPipe(z.uuid());

@Controller('conversations')
@UseGuards(AuthGuard)
export class ConversationsController {
  constructor(@Inject(DB) private readonly db: Database) {}

  @Get()
  list(@CurrentUser() me: AccessTokenClaims): Promise<ConversationSummary[]> {
    return listConversations(this.db, me.sub);
  }

  /**
   * Chat shuru karo: phone number se (woh abhi app pe nahi hai to bhi), ya listing pe "Chat" dabao —
   * tab us listing ke poster se, aur chat ke upar woh property.
   */
  @Post()
  @RateLimit(RULES.startChat)
  async start(
    @CurrentUser() me: AccessTokenClaims,
    @Body(new ZodValidationPipe(startConversationSchema)) body: StartConversation,
  ): Promise<ConversationSummary> {
    let otherId: string;
    if (body.phone) {
      if (body.phone === me.phone)
        throw new BadRequestException("You can't start a chat with yourself");
      otherId = (await upsertUserByPhone(this.db, body.phone)).id;
    } else {
      const listing = await getListing(this.db, body.listingId!);
      if (!listing) throw new NotFoundException('Listing not found');
      if (listing.postedBy.id === me.sub) throw new BadRequestException('This is your own listing');
      otherId = listing.postedBy.id;
    }
    const conversation = await getOrCreateDirectConversation(this.db, {
      userA: me.sub,
      userB: otherId,
      listingId: body.listingId,
    });
    return (await getConversationSummary(this.db, me.sub, conversation.id))!;
  }

  @Get(':id/messages')
  async messages(
    @CurrentUser() me: AccessTokenClaims,
    @Param('id', uuidPipe) id: string,
    @Query(new ZodValidationPipe(listMessagesQuerySchema)) query: ListMessagesQuery,
  ): Promise<ChatMessage[]> {
    const members = await getMemberIds(this.db, id);
    if (!members.includes(me.sub)) throw new ForbiddenException();
    return listMessages(this.db, id, query);
  }
}
