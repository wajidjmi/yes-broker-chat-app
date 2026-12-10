import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { MESSAGE_TYPES } from './enums';
import { sendMessageSchema } from './message';

const base = () => ({ clientMsgId: randomUUID(), conversationId: randomUUID() });

describe('sendMessageSchema', () => {
  it('har MESSAGE_TYPE ke liye schema hai (enum aur schema sync mein rahein)', () => {
    const handled = sendMessageSchema.options.map((o) => o.shape.type.value);
    expect([...handled].sort()).toEqual([...MESSAGE_TYPES].sort());
  });

  it('text message accept karta hai aur trim karta hai', () => {
    const msg = sendMessageSchema.parse({ ...base(), type: 'text', body: '  Site visit kal? ' });
    expect(msg).toMatchObject({ type: 'text', body: 'Site visit kal?' });
  });

  it('khaali text reject karta hai', () => {
    expect(sendMessageSchema.safeParse({ ...base(), type: 'text', body: '   ' }).success).toBe(
      false,
    );
  });

  it('clientMsgId UUID hona chahiye', () => {
    const r = sendMessageSchema.safeParse({
      ...base(),
      clientMsgId: '1',
      type: 'text',
      body: 'hi',
    });
    expect(r.success).toBe(false);
  });

  it('image sirf https URL se', () => {
    const img = { ...base(), type: 'image', width: 800, height: 600 };
    expect(sendMessageSchema.safeParse({ ...img, mediaUrl: 'https://cdn.x/a.jpg' }).success).toBe(
      true,
    );
    expect(sendMessageSchema.safeParse({ ...img, mediaUrl: 'http://cdn.x/a.jpg' }).success).toBe(
      false,
    );
  });

  it('listing card aur location accept karta hai', () => {
    expect(
      sendMessageSchema.safeParse({ ...base(), type: 'listing_card', listingId: randomUUID() })
        .success,
    ).toBe(true);
    expect(
      sendMessageSchema.safeParse({
        ...base(),
        type: 'location',
        location: { lat: 28.44, lng: 77.06 },
      }).success,
    ).toBe(true);
  });
});
