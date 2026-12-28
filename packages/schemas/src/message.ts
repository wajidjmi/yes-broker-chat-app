import { z } from 'zod';
import { latLngSchema, mediaUrlSchema } from './common';

// clientMsgId phone khud banata hai — retry pe server isi se duplicate pakadta hai (idempotency)
const base = {
  clientMsgId: z.uuid(),
  conversationId: z.uuid(),
};

export const sendMessageSchema = z.discriminatedUnion('type', [
  z.object({ ...base, type: z.literal('text'), body: z.string().trim().min(1).max(4000) }),
  z.object({
    ...base,
    type: z.literal('image'),
    mediaUrl: mediaUrlSchema,
    width: z.int().positive(),
    height: z.int().positive(),
    caption: z.string().trim().max(1000).optional(),
  }),
  z.object({ ...base, type: z.literal('listing_card'), listingId: z.uuid() }),
  z.object({
    ...base,
    type: z.literal('location'),
    location: latLngSchema,
    label: z.string().trim().max(200).optional(),
  }),
]);

export type SendMessage = z.output<typeof sendMessageSchema>;
