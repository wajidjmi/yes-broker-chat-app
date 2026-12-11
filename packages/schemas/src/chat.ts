import { z } from 'zod';
import { indianPhoneSchema } from './common';
import type { MessageType, UserRole } from './enums';
import type { SendMessage } from './message';

// Server ↔ client ke beech chat ka data isi shape mein jaata hai — gateway, API aur app teeno yahi use karte hain.

export interface ChatMessage {
  id: string;
  conversationId: string;
  seq: number;
  senderId: string;
  clientMsgId: string;
  type: MessageType;
  body: string | null;
  payload: Record<string, unknown> | null;
  /** ISO timestamp */
  createdAt: string;
}

export interface PublicUser {
  id: string;
  phone: string;
  name: string | null;
}

/** /v1/me — apna poora profile */
export interface MyProfile extends PublicUser {
  role: UserRole | null;
  companyName: string | null;
}

export interface ConversationMemberState extends PublicUser {
  lastDeliveredSeq: number;
  lastReadSeq: number;
}

export interface ConversationSummary {
  id: string;
  listingId: string | null;
  lastSeq: number;
  lastMessage: ChatMessage | null;
  /** Mera kahaan tak padha hua hai */
  myLastReadSeq: number;
  unreadCount: number;
  /** Mere alawa baaki members (direct chat mein ek) */
  peers: ConversationMemberState[];
}

export interface AuthResponse {
  accessToken: string;
  user: PublicUser;
}

/** Message input (text/image/...) ko DB ke body + payload mein todta hai */
export function messageContent(input: SendMessage): {
  body: string | null;
  payload: Record<string, unknown> | null;
} {
  switch (input.type) {
    case 'text':
      return { body: input.body, payload: null };
    case 'image':
      return {
        body: input.caption ?? null,
        payload: { mediaUrl: input.mediaUrl, width: input.width, height: input.height },
      };
    case 'listing_card':
      return { body: null, payload: { listingId: input.listingId } };
    case 'location':
      return { body: input.label ?? null, payload: { ...input.location } };
  }
}

export interface ImagePayload {
  mediaUrl: string;
  width: number;
  height: number;
}

/** Photo message ka payload — type image na ho ya data adhoora ho to null */
export function imagePayload(m: Pick<ChatMessage, 'type' | 'payload'>): ImagePayload | null {
  const p = m.payload;
  if (m.type !== 'image' || !p) return null;
  const { mediaUrl, width, height } = p as Partial<ImagePayload>;
  if (typeof mediaUrl !== 'string' || !(Number(width) > 0) || !(Number(height) > 0)) return null;
  return { mediaUrl, width: Number(width), height: Number(height) };
}

/** Chat list aur notification ki ek line: text jaisa hai, photo → "📷 Photo" (caption ho to woh) */
export function messagePreview(m: Pick<ChatMessage, 'type' | 'body'>): string {
  switch (m.type) {
    case 'text':
      return m.body ?? '';
    case 'image':
      return `📷 ${m.body || 'Photo'}`;
    case 'listing_card':
      return '🏠 Property';
    case 'location':
      return `📍 ${m.body || 'Location'}`;
  }
}

// ---------- REST inputs ----------

/** Number se chat, ya listing pe "Chat" dabao (tab uske poster se chat) */
export const startConversationSchema = z
  .object({
    phone: indianPhoneSchema.optional(),
    listingId: z.uuid().optional(),
  })
  .refine((d) => d.phone !== undefined || d.listingId !== undefined, {
    message: 'A phone number or listing is required',
    path: ['phone'],
  });
export type StartConversation = z.output<typeof startConversationSchema>;

export const MESSAGE_PAGE_MAX = 100;

export const listMessagesQuerySchema = z.object({
  /** Is seq ke baad wale (reconnect sync / gap fill) */
  afterSeq: z.coerce.number().int().nonnegative().optional(),
  /** Is seq se pehle wale (upar scroll karke purane messages) */
  beforeSeq: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(MESSAGE_PAGE_MAX).default(50),
});
export type ListMessagesQuery = z.output<typeof listMessagesQuerySchema>;

// ---------- Socket events ----------

export const receiptSchema = z.object({
  conversationId: z.uuid(),
  seq: z.int().positive(),
  kind: z.enum(['delivered', 'read']),
});
export type Receipt = z.output<typeof receiptSchema>;

export const typingSchema = z.object({
  conversationId: z.uuid(),
  isTyping: z.boolean(),
});
export type Typing = z.output<typeof typingSchema>;

export const presenceQuerySchema = z.object({ userIds: z.array(z.uuid()).max(500) });

export type AckError = { ok: false; code: 'invalid' | 'forbidden' | 'internal'; message: string };
export type Ack<T> = ({ ok: true } & T) | AckError;

export interface ReceiptUpdate {
  conversationId: string;
  userId: string;
  lastDeliveredSeq: number;
  lastReadSeq: number;
}

export interface PresenceUpdate {
  userId: string;
  online: boolean;
  /** ISO, offline hone pe */
  lastSeenAt: string | null;
}

/** Client → Server */
export interface ClientToServerEvents {
  'message:send': (input: SendMessage, ack: (res: Ack<{ message: ChatMessage }>) => void) => void;
  receipt: (input: Receipt) => void;
  typing: (input: Typing) => void;
  'presence:query': (
    input: { userIds: string[] },
    ack: (res: Ack<{ presence: PresenceUpdate[] }>) => void,
  ) => void;
}

/** Server → Client */
export interface ServerToClientEvents {
  'message:new': (message: ChatMessage) => void;
  'receipt:update': (update: ReceiptUpdate) => void;
  typing: (input: Typing & { userId: string }) => void;
  presence: (update: PresenceUpdate) => void;
}
