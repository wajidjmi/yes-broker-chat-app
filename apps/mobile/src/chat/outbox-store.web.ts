import type { OutboxStore, PendingMessage } from '@yes-broker/chat-core';

// Web pe pending messages localStorage mein (har user ki alag key). Tab band karke kholo → wapas.

type KeyValue = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function createOutboxStore(
  userId: string,
  storage: KeyValue = globalThis.localStorage,
): OutboxStore {
  const key = `yes-broker:outbox:${userId}`;
  const read = (): PendingMessage[] => {
    try {
      return JSON.parse(storage.getItem(key) ?? '[]') as PendingMessage[];
    } catch {
      return [];
    }
  };
  const write = (items: PendingMessage[]) =>
    items.length ? storage.setItem(key, JSON.stringify(items)) : storage.removeItem(key);

  return {
    load: () => Promise.resolve(read()),
    add(item) {
      const id = item.input.clientMsgId;
      write([...read().filter((i) => i.input.clientMsgId !== id), item]);
      return Promise.resolve();
    },
    remove(clientMsgId) {
      write(read().filter((i) => i.input.clientMsgId !== clientMsgId));
      return Promise.resolve();
    },
  };
}
