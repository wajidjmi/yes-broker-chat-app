import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { MESSAGE_TYPES } from './enums';
import { imagePayload, messagePreview } from './chat';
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

  it('image sirf apne server (/uploads/…) se — bahar ka koi link nahi (tracking photo)', () => {
    const img = { ...base(), type: 'image', width: 800, height: 600 };
    const ok = (mediaUrl: string) => sendMessageSchema.safeParse({ ...img, mediaUrl }).success;
    expect(ok('https://cdn.x/a.jpg')).toBe(false);
    expect(ok('/uploads/3f2a.jpg')).toBe(true);
    expect(ok('http://cdn.x/a.jpg')).toBe(false);
    expect(ok('/uploads/../.env')).toBe(false);
    expect(ok('javascript:alert(1)')).toBe(false);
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

describe('imagePayload / messagePreview', () => {
  it('photo: payload padhta hai, adhoora ho to null', () => {
    const payload = { mediaUrl: '/uploads/a.jpg', width: 800, height: 600 };
    expect(imagePayload({ type: 'image', payload })).toEqual(payload);
    expect(imagePayload({ type: 'image', payload: { mediaUrl: '/uploads/a.jpg' } })).toBeNull();
    expect(imagePayload({ type: 'text', payload })).toBeNull();
  });

  it('chat list ki line: text, photo (caption ke saath ya bina)', () => {
    expect(messagePreview({ type: 'text', body: 'Hello' })).toBe('Hello');
    expect(messagePreview({ type: 'image', body: null })).toBe('📷 Photo');
    expect(messagePreview({ type: 'image', body: 'Lobby' })).toBe('📷 Lobby');
  });
});
