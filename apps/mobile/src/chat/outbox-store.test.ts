import type { OutboxStore, PendingMessage } from '@yes-broker/chat-core';
import { createOutboxStore as sqliteStore, OUTBOX_SQL, type OutboxDb } from './outbox-store';
import { createOutboxStore as webStore } from './outbox-store.web';

const msg = (id: string, body = id): PendingMessage => ({
  input: { type: 'text', conversationId: 'c1', clientMsgId: id, body },
  createdAt: '2026-12-10T10:00:00.000Z',
});

/** SQLite ka chhota fake — sirf hamari 3 queries samajhta hai */
function fakeDb() {
  const rows: { user: string; id: string; item: string; at: number }[] = [];
  let clock = 0;
  const db: OutboxDb = {
    execAsync: async () => undefined,
    getAllAsync: (async (sql: string, params: string[]) => {
      expect(sql).toBe(OUTBOX_SQL.load);
      return rows.filter((r) => r.user === params[0]).map((r) => ({ item: r.item }));
    }) as OutboxDb['getAllAsync'],
    runAsync: (async (sql: string, params: (string | number)[]) => {
      const [user, id] = params as [string, string];
      const i = rows.findIndex((r) => r.user === user && r.id === id);
      if (i !== -1) rows.splice(i, 1);
      if (sql === OUTBOX_SQL.add) rows.push({ user, id, item: params[2] as string, at: ++clock });
      else expect(sql).toBe(OUTBOX_SQL.remove);
      return { lastInsertRowId: 0, changes: 1 };
    }) as OutboxDb['runAsync'],
  };
  return () => Promise.resolve(db);
}

const stores: [string, (user: string) => OutboxStore][] = [
  [
    'sqlite (phone)',
    (
      (open) => (user: string) =>
        sqliteStore(user, open)
    )(fakeDb()),
  ],
  [
    'localStorage (web)',
    (
      (data: Map<string, string>) => (user: string) =>
        webStore(user, {
          getItem: (k) => data.get(k) ?? null,
          setItem: (k, v) => void data.set(k, v),
          removeItem: (k) => void data.delete(k),
        })
    )(new Map()),
  ],
];

describe.each(stores)('outbox store: %s', (_, open) => {
  it('add order mein wapas, remove hata deta hai, dobara add = end mein (duplicate nahi)', async () => {
    const store = open('u1');
    await store.add(msg('a'));
    await store.add(msg('b'));
    await store.add(msg('c'));
    await store.remove('b');
    await store.add(msg('a', 'retry'));

    // "App dobara kholi" — naya store object, same user
    const reopened = await open('u1').load();
    expect(
      reopened.map((m) => [m.input.clientMsgId, m.input.type === 'text' && m.input.body]),
    ).toEqual([
      ['c', 'c'],
      ['a', 'retry'],
    ]);
    expect(reopened[0]!.createdAt).toBe('2026-12-10T10:00:00.000Z');
  });

  it('har user ka outbox alag', async () => {
    await open('u2').add(msg('x'));
    expect(await open('u3').load()).toEqual([]);
    expect((await open('u2').load()).map((m) => m.input.clientMsgId)).toEqual(['x']);
  });
});
