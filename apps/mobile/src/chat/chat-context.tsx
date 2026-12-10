import { ChatClient, createSocketIoTransport, type ChatState } from '@yes-broker/chat-core';
import * as Crypto from 'expo-crypto';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import { useAuth } from '@/auth/auth-context';
import { CHAT_URL } from '@/config';
import { createOutboxStore } from './outbox-store';

const ChatContext = createContext<ChatClient | null>(null);

/** Login hote hi chat engine start, logout pe band */
export function ChatProvider({ children }: { children: ReactNode }) {
  const { state, api } = useAuth();
  const [client, setClient] = useState<ChatClient | null>(null);
  const userId = state.status === 'signedIn' ? state.user.id : null;
  const token = state.status === 'signedIn' ? state.token : null;

  useEffect(() => {
    if (!userId || !token) return;
    const chat = new ChatClient({
      userId,
      api,
      transport: createSocketIoTransport(CHAT_URL, () => token),
      generateId: () => Crypto.randomUUID(),
      // Pending messages phone mein save — app band karke kholo to bhi chale jaate hain
      outboxStore: createOutboxStore(userId),
    });
    chat.start();
    setClient(chat);

    const sub = AppState.addEventListener('change', (s) => chat.setAppActive(s === 'active'));
    return () => {
      sub.remove();
      chat.stop();
      setClient(null);
    };
  }, [userId, token, api]);

  return <ChatContext.Provider value={client}>{children}</ChatContext.Provider>;
}

export function useChatClient(): ChatClient {
  const client = useContext(ChatContext);
  if (!client) throw new Error('Chat client has not started yet');
  return client;
}

/** Chat state — koi bhi badlaav aaye to screen re-render */
export function useChatState(): ChatState {
  const client = useChatClient();
  return useSyncExternalStore(client.subscribe, client.getState, client.getState);
}

export function useChatReady(): boolean {
  return useContext(ChatContext) !== null;
}
