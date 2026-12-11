import {
  BadRequestException,
  ConflictException,
  Controller,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { AccessTokenClaims } from '@yes-broker/auth';
import {
  countCallsSince,
  findUserById,
  getCallTarget,
  recordCallRequest,
  type Database,
} from '@yes-broker/db';
import { MAX_CALLS_PER_HOUR, type CallResponse } from '@yes-broker/schemas';
import { z } from 'zod';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DB } from '../db/db.module';
import { CALL_PROVIDER, type CallProvider } from './call.provider';

const HOUR = 60 * 60 * 1000;

@Controller('listings')
@UseGuards(AuthGuard)
export class CallsController {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(CALL_PROVIDER) private readonly calls: CallProvider,
  ) {}

  /** Listing pe "Call" — number kisi ko nahi milta, provider dono ko jodta hai */
  @Post(':id/call')
  @HttpCode(201)
  async call(
    @CurrentUser() me: AccessTokenClaims,
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
  ): Promise<CallResponse> {
    const target = await getCallTarget(this.db, id);
    if (!target) throw new NotFoundException('Listing not found');
    if (target.posterId === me.sub)
      throw new BadRequestException("You can't call your own listing");
    if (target.status !== 'active')
      throw new ConflictException('This listing is no longer available');
    if ((await countCallsSince(this.db, me.sub, new Date(Date.now() - HOUR))) >= MAX_CALLS_PER_HOUR)
      throw new HttpException(
        'Too many calls in the last hour. Please try again later or send a chat message.',
        HttpStatus.TOO_MANY_REQUESTS,
      );

    const caller = await findUserById(this.db, me.sub);
    if (!caller) throw new NotFoundException();
    const { providerCallId } = await this.calls.connect({
      from: caller.phone,
      to: target.posterPhone,
      ref: id,
    });
    const status = this.calls.live ? 'connecting' : 'dev';
    await recordCallRequest(this.db, {
      listingId: id,
      callerId: me.sub,
      calleeId: target.posterId,
      status,
      providerCallId,
    });
    const who = target.posterName ?? 'the owner';
    return status === 'connecting'
      ? {
          status,
          message: `We're calling you now. Pick up to be connected to ${who} — your numbers stay private.`,
        }
      : {
          status,
          message: `Calling isn't set up yet (dev mode). In the live app we'll call you and connect you to ${who} — numbers stay private.`,
        };
  }
}
