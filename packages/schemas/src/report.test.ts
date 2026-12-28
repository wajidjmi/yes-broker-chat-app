import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createReportSchema } from './report';

describe('createReportSchema', () => {
  it('listing report: listing ke reasons', () => {
    const r = { target: 'listing', listingId: randomUUID(), reason: 'fake' };
    expect(createReportSchema.safeParse(r).success).toBe(true);
    // Chat wala reason listing pe nahi
    expect(createReportSchema.safeParse({ ...r, reason: 'spam' }).success).toBe(false);
  });

  it('user report: chat ka id chahiye, user id nahi', () => {
    const r = { target: 'user', conversationId: randomUUID(), reason: 'spam' };
    expect(createReportSchema.safeParse(r).success).toBe(true);
    expect(
      createReportSchema.safeParse({ target: 'user', userId: randomUUID(), reason: 'spam' })
        .success,
    ).toBe(false);
  });

  it('"Something else" pe likhna zaroori (details field pe error)', () => {
    const r = { target: 'listing', listingId: randomUUID(), reason: 'other', details: ' short ' };
    const res = createReportSchema.safeParse(r);
    expect(res.success).toBe(false);
    expect(res.error?.issues[0]?.path).toEqual(['details']);
    expect(
      createReportSchema.safeParse({ ...r, details: 'Owner asked for token money first' }).success,
    ).toBe(true);
  });

  it('details 1000 se zyada nahi', () => {
    const r = {
      target: 'listing',
      listingId: randomUUID(),
      reason: 'fake',
      details: 'x'.repeat(1001),
    };
    expect(createReportSchema.safeParse(r).success).toBe(false);
  });
});
