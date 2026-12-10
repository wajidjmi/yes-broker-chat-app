import type { OutboxStore, PendingMessage } from '@yes-broker/chat-core';
import * as SQLite from 'expo-sqlite';

// Phone pe pending messages SQLite mein — app kill / phone restart ke baad bhi bachte hain.
// Web ka version: outbox-store.web.ts (localStorage).

export const OUTBOX_SQL = {
  create: `CREATE TABLE IF NOT EXISTS chat_outbox (
    user_id TEXT NOT NULL,
    client_msg_id TEXT NOT NULL,
    item TEXT NOT NULL,
    added_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, client_msg_id)
  )`,
  load: 'SELECT item FROM chat_outbox WHERE user_id = ? ORDER BY added_at, rowid',
  add: 'INSERT OR REPLACE INTO chat_outbox (user_id, client_msg_id, item, added_at) VALUES (?, ?, ?, ?)',
  remove: 'DELETE FROM chat_outbox WHERE user_id = ? AND client_msg_id = ?',
} as const;

/** Sirf jo hum use karte hain — tests mein fake de sakte hain */
export type OutboxDb = Pick<SQLite.SQLiteDatabase, 'execAsync' | 'runAsync' | 'getAllAsync'>;

let shared: Promise<OutboxDb> | null = null;
const openDefault = () =>
  (shared ??= SQLite.openDatabaseAsync('yes-broker.db').then(async (db) => {
    await db.execAsync(OUTBOX_SQL.create);
    return db;
  }));

export function createOutboxStore(
  userId: string,
  openDb: () => Promise<OutboxDb> = openDefault,
): OutboxStore {
  return {
    async load() {
      const db = await openDb();
      const rows = await db.getAllAsync<{ item: string }>(OUTBOX_SQL.load, [userId]);
      return rows.map((r) => JSON.parse(r.item) as PendingMessage);
    },
    async add(item) {
      const db = await openDb();
      await db.runAsync(OUTBOX_SQL.add, [
        userId,
        item.input.clientMsgId,
        JSON.stringify(item),
        Date.now(),
      ]);
    },
    async remove(clientMsgId) {
      const db = await openDb();
      await db.runAsync(OUTBOX_SQL.remove, [userId, clientMsgId]);
    },
  };
}
