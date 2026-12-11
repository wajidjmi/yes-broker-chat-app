import { deletePushTokens, findUserById, pushTokensFor, type Database } from '@yes-broker/db';
import { messagePreview, type ChatMessage } from '@yes-broker/schemas';
import type { PresenceStore } from './presence';

// Offline user ko naye message ki notification (Expo push → FCM / APNs).
// Abhi gateway se seedha; scale pe ye kaam queue (BullMQ) mein jaayega — PushSender interface wahi rahega.

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
}

export interface PushSender {
  /** Jo tokens ab kisi phone pe nahi (app uninstall) — unhe DB se hata do */
  send(messages: PushMessage[]): Promise<{ invalidTokens: string[] }>;
}

/** Android pe notification ka channel — app bhi isi naam se banati hai */
export const MESSAGES_CHANNEL = 'messages';
const EXPO_SEND_URL = 'https://exp.host/--/api/v2/push/send';
/** Expo ek request mein max 100 */
const BATCH = 100;

type ExpoTicket = { status: 'ok'; id: string } | { status: 'error'; details?: { error?: string } };

export class ExpoPushSender implements PushSender {
  constructor(
    private readonly opts: {
      /** Expo dashboard mein "enhanced push security" on ho tab */
      accessToken?: string;
      fetch?: typeof fetch;
      logger?: Pick<Console, 'error'>;
    } = {},
  ) {}

  async send(messages: PushMessage[]) {
    const { fetch: fetchFn = fetch, logger = console, accessToken } = this.opts;
    const invalidTokens: string[] = [];
    for (let i = 0; i < messages.length; i += BATCH) {
      const batch = messages.slice(i, i + BATCH).map((m) => ({
        ...m,
        sound: 'default',
        priority: 'high',
        channelId: MESSAGES_CHANNEL,
      }));
      try {
        const res = await fetchFn(EXPO_SEND_URL, {
          method: 'POST',
          headers: {
            accept: 'application/json',
            'content-type': 'application/json',
            ...(accessToken && { authorization: `Bearer ${accessToken}` }),
          },
          body: JSON.stringify(batch),
        });
        const json = (await res.json().catch(() => ({}))) as { data?: ExpoTicket[] };
        if (!res.ok) {
          logger.error(`[push] Expo ${res.status}`, json);
          continue;
        }
        // Tickets usi order mein jaise messages
        json.data?.forEach((t, j) => {
          if (t.status === 'error' && t.details?.error === 'DeviceNotRegistered')
            invalidTokens.push(batch[j]!.to);
        });
      } catch (err) {
        // Notification na jaaye to chat nahi rukti — message DB mein hai, app khulte hi sync
        logger.error('[push] send failed', err);
      }
    }
    return { invalidTokens };
  }
}

const MAX_BODY = 150;

/** Naya message → jo members abhi online nahi (koi connection khula nahi) unke phones pe notification */
export async function notifyOfflineMembers(
  deps: { db: Database; presence: PresenceStore; push: PushSender },
  message: ChatMessage,
  members: string[],
): Promise<number> {
  const { db, presence, push } = deps;
  const recipients = members.filter((m) => m !== message.senderId);
  if (!recipients.length) return 0;
  const online = await presence.onlineUserIds(recipients);
  const offline = recipients.filter((id) => !online.has(id));
  const tokens = await pushTokensFor(db, offline);
  if (!tokens.length) return 0;

  const sender = await findUserById(db, message.senderId);
  const preview = messagePreview(message);
  const body = preview.length > MAX_BODY ? `${preview.slice(0, MAX_BODY - 1)}…` : preview;
  const { invalidTokens } = await push.send(
    tokens.map(({ token }) => ({
      to: token,
      // Number kabhi nahi (listing chat mein masking) — naam na ho to generic
      title: sender?.name ?? 'New message',
      body,
      data: { conversationId: message.conversationId },
    })),
  );
  await deletePushTokens(db, invalidTokens);
  return tokens.length;
}
