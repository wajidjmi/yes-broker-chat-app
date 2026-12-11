import { describe, expect, it } from 'vitest';
import { hasGapBefore, maxSeq, tickStatus, upsertMessages, type LocalMessage } from './messages';
import { conversation, serverMessage } from './test-utils';

const confirmed = (seq: number, senderId = 'me'): LocalMessage =>
  serverMessage('c1', seq, senderId);
const pending = (clientMsgId: string, at: string): LocalMessage => ({
  ...serverMessage('c1', 0, 'me', { clientMsgId }),
  seq: null,
  createdAt: at,
});

describe('upsertMessages', () => {
  it('ulte order mein aaye messages seq se sort ho jaate hain', () => {
    const list = upsertMessages([], [confirmed(3), confirmed(1), confirmed(2)]);
    expect(list.map((m) => m.seq)).toEqual([1, 2, 3]);
  });

  it('pending messages hamesha confirmed ke baad', () => {
    const list = upsertMessages([pending('p1', '2026-01-01T00:00:00Z')], [confirmed(1, 'peer')]);
    expect(list.map((m) => m.seq)).toEqual([1, null]);
  });

  it('ack aane pe pending ko confirmed se replace karta hai (duplicate nahi)', () => {
    const p = pending('abc', '2026-01-01T00:00:00Z');
    const acked = { ...serverMessage('c1', 7, 'me', { clientMsgId: 'abc' }) };
    const list = upsertMessages([p], [acked]);
    expect(list).toHaveLength(1);
    expect(list[0]?.seq).toBe(7);
  });

  it('sync mein same seq dobara aaye to duplicate nahi', () => {
    const list = upsertMessages([confirmed(1), confirmed(2)], [confirmed(2), confirmed(3)]);
    expect(list.map((m) => m.seq)).toEqual([1, 2, 3]);
  });

  it('confirmed message ko purane pending se overwrite nahi karta', () => {
    const acked = serverMessage('c1', 4, 'me', { clientMsgId: 'x' });
    const stale = { ...pending('x', '2026-01-01T00:00:00Z') };
    expect(upsertMessages([acked], [stale])[0]?.seq).toBe(4);
  });
});

describe('gap detection', () => {
  it('3 ke baad 5 aaye to gap', () => {
    const list = [confirmed(1), confirmed(2), confirmed(3)];
    expect(maxSeq(list)).toBe(3);
    expect(hasGapBefore(list, 4)).toBe(false);
    expect(hasGapBefore(list, 5)).toBe(true);
  });

  it('khaali list (chat abhi khuli nahi) mein gap nahi maante', () => {
    expect(hasGapBefore([], 10)).toBe(false);
  });
});

describe('tickStatus', () => {
  const conv = (delivered: number, read: number) =>
    conversation('c1', 'peer', {
      peers: [
        {
          id: 'peer',
          phone: '',
          name: null,
          deleted: false,
          lastDeliveredSeq: delivered,
          lastReadSeq: read,
        },
      ],
    });

  it.each([
    ['pending', pending('p', '2026-01-01T00:00:00Z'), conv(0, 0)],
    ['sent', confirmed(5), conv(4, 4)],
    ['delivered', confirmed(5), conv(5, 4)],
    ['read', confirmed(5), conv(5, 5)],
    ['failed', { ...confirmed(5), failed: true }, conv(5, 5)],
  ] as const)('%s', (expected, message, c) => {
    expect(tickStatus(message, c)).toBe(expected);
  });
});
