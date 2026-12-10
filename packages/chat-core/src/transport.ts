import type {
  Ack,
  ChatMessage,
  ClientToServerEvents,
  PresenceUpdate,
  Receipt,
  SendMessage,
  ServerToClientEvents,
  Typing,
} from '@yes-broker/schemas';
import { io, type Socket } from 'socket.io-client';

/**
 * Chat engine ko sirf itna chahiye. Socket.IO ki jagah kal kuch aur (jaise native WebSocket)
 * lagana ho to sirf naya transport likho. Tests mein fake transport lagta hai.
 */
export interface ChatTransport {
  readonly connected: boolean;
  connect(): void;
  disconnect(): void;
  onStatus(handler: (status: 'connected' | 'disconnected') => void): void;
  on<E extends keyof ServerToClientEvents>(event: E, handler: ServerToClientEvents[E]): void;
  /** Timeout pe throw karta hai */
  sendMessage(input: SendMessage, timeoutMs: number): Promise<Ack<{ message: ChatMessage }>>;
  sendReceipt(input: Receipt): void;
  sendTyping(input: Typing): void;
  queryPresence(userIds: string[], timeoutMs: number): Promise<Ack<{ presence: PresenceUpdate[] }>>;
}

export function createSocketIoTransport(url: string, getToken: () => string | null): ChatTransport {
  const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(url, {
    autoConnect: false,
    // Sirf WebSocket — server bhi yahi leta hai (sticky sessions nahi chahiye)
    transports: ['websocket'],
    // Har reconnect pe naya token
    auth: (cb) => cb({ token: getToken() }),
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10_000,
    // Jitter: server restart pe saare users ek saath na tootein (thundering herd)
    randomizationFactor: 0.5,
  });

  return {
    get connected() {
      return socket.connected;
    },
    connect: () => void socket.connect(),
    disconnect: () => void socket.disconnect(),
    onStatus(handler) {
      socket.on('connect', () => handler('connected'));
      socket.on('disconnect', () => handler('disconnected'));
      socket.on('connect_error', () => handler('disconnected'));
    },
    on(event, handler) {
      socket.on(event, handler as never);
    },
    sendMessage: (input, timeoutMs) => socket.timeout(timeoutMs).emitWithAck('message:send', input),
    sendReceipt: (input) => void socket.emit('receipt', input),
    sendTyping: (input) => void socket.emit('typing', input),
    queryPresence: (userIds, timeoutMs) =>
      socket.timeout(timeoutMs).emitWithAck('presence:query', { userIds }),
  };
}
