import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { AccessTokenClaims } from '@yes-broker/auth';
import {
  getConversationSummary,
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

const uuidPipe = new ZodValidationPipe(z.uuid());

@Controller('conversations')
@UseGuards(AuthGuard)
export class ConversationsController {
  constructor(@Inject(DB) private readonly db: Database) {}

  @Get()
  list(@CurrentUser() me: AccessTokenClaims): Promise<ConversationSummary[]> {
    return listConversations(this.db, me.sub);
  }

  /** Phone number se chat shuru karo. Woh number abhi app pe nahi hai to bhi chat ban jaati hai. */
  @Post()
  async start(
    @CurrentUser() me: AccessTokenClaims,
    @Body(new ZodValidationPipe(startConversationSchema)) body: StartConversation,
  ): Promise<ConversationSummary> {
    if (body.phone === me.phone) throw new BadRequestException('Khud se chat nahi ho sakti');
    const other = await upsertUserByPhone(this.db, body.phone);
    const conversation = await getOrCreateDirectConversation(this.db, {
      userA: me.sub,
      userB: other.id,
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
