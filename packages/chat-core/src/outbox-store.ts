import type { SendMessage } from '@yes-broker/schemas';

/** Ek message jo abhi server tak nahi pahuncha — app band ho jaaye to bhi bachna chahiye */
export interface PendingMessage {
  input: SendMessage;
  /** Jab user ne bheja (screen pe wahi time dikhe) */
  createdAt: string;
}

/**
 * Outbox kahan save ho — phone pe SQLite, web pe localStorage, tests mein memory.
 * Ek store = ek user (key/table mein userId app deti hai). Order = jis order mein add hua.
 */
export interface OutboxStore {
  load(): Promise<PendingMessage[]>;
  add(item: PendingMessage): Promise<void>;
  remove(clientMsgId: string): Promise<void>;
}

/** Tests / bina storage ke — process band = gaya */
export class MemoryOutboxStore implements OutboxStore {
  items: PendingMessage[] = [];

  load() {
    return Promise.resolve([...this.items]);
  }

  add(item: PendingMessage) {
    this.items = [
      ...this.items.filter((i) => i.input.clientMsgId !== item.input.clientMsgId),
      item,
    ];
    return Promise.resolve();
  }

  remove(clientMsgId: string) {
    this.items = this.items.filter((i) => i.input.clientMsgId !== clientMsgId);
    return Promise.resolve();
  }
}
