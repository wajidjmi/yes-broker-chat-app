import { tickStatus, type LocalMessage } from '@yes-broker/chat-core';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/auth/auth-context';
import { useChatClient, useChatState } from '@/chat/chat-context';
import { ChatHeaderTitle } from '@/components/chat-header-title';
import { ChatInputBar } from '@/components/chat-input-bar';
import { ConnectionBanner } from '@/components/connection-banner';
import { DaySeparator } from '@/components/day-separator';
import { MessageBubble } from '@/components/message-bubble';
import { formatDay, isSameDay } from '@/lib/format';
import { colors } from '@/theme';

type Row =
  | { kind: 'message'; key: string; message: LocalMessage }
  | { kind: 'day'; key: string; label: string };

/** Messages ke beech din ke separators. Inverted list ke liye ulta (naya sabse pehle). */
function buildRows(messages: LocalMessage[]): Row[] {
  const rows: Row[] = [];
  messages.forEach((m, i) => {
    const prev = messages[i - 1];
    if (!prev || !isSameDay(prev.createdAt, m.createdAt)) {
      rows.push({
        kind: 'day',
        key: `day-${m.createdAt.slice(0, 10)}-${i}`,
        label: formatDay(m.createdAt),
      });
    }
    rows.push({ kind: 'message', key: m.clientMsgId, message: m });
  });
  return rows.reverse();
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const chat = useChatClient();
  const { user } = useSession();
  const state = useChatState();
  const insets = useSafeAreaInsets();

  const conversation = state.conversations.find((c) => c.id === id);
  const messages = state.messages[id];
  const peer = conversation?.peers[0];
  const rows = useMemo(() => buildRows(messages ?? []), [messages]);

  useEffect(() => {
    void chat.openConversation(id);
    return () => chat.closeConversation();
  }, [chat, id]);

  const onRetry = useCallback((m: LocalMessage) => chat.retry(id, m.clientMsgId), [chat, id]);

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
    >
      <Stack.Screen
        options={{
          headerTitle: () =>
            peer ? (
              <ChatHeaderTitle
                peer={peer}
                presence={state.presence[peer.id]}
                isTyping={(state.typing[id]?.length ?? 0) > 0}
              />
            ) : null,
        }}
      />
      <ConnectionBanner state={state.connection} />
      <FlatList
        inverted
        data={rows}
        keyExtractor={(r) => r.key}
        renderItem={({ item }) =>
          item.kind === 'day' ? (
            <DaySeparator label={item.label} />
          ) : (
            <MessageBubble
              message={item.message}
              isMine={item.message.senderId === user.id}
              tick={
                item.message.senderId === user.id
                  ? tickStatus(item.message, conversation)
                  : undefined
              }
              onRetry={onRetry}
            />
          )
        }
        onEndReached={() => void chat.loadOlder(id)}
        onEndReachedThreshold={0.3}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
      />
      <View style={{ paddingBottom: insets.bottom }}>
        <ChatInputBar
          onSend={(text) => chat.sendText(id, text)}
          onTyping={(t) => chat.setTyping(id, t)}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.chatBackground },
  list: { paddingVertical: 8 },
});
