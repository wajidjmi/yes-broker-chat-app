import { tickStatus, type LocalMessage } from '@yes-broker/chat-core';
import { imagePayload, type ListingPhoto } from '@yes-broker/schemas';
import * as ImagePicker from 'expo-image-picker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useSession } from '@/auth/auth-context';
import { useChatClient, useChatState } from '@/chat/chat-context';
import { ChatHeaderTitle } from '@/components/chat-header-title';
import { ChatInputBar } from '@/components/chat-input-bar';
import { ConnectionBanner } from '@/components/connection-banner';
import { DaySeparator } from '@/components/day-separator';
import { MessageBubble } from '@/components/message-bubble';
import { PhotoGallery } from '@/components/photo-gallery';
import { formatDay, isSameDay } from '@/lib/format';
import { uploadPhoto } from '@/lib/media';
import { colors, spacing } from '@/theme';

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
  const { api } = useAuth();
  const [attaching, setAttaching] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<ListingPhoto | null>(null);
  const state = useChatState();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const conversation = state.conversations.find((c) => c.id === id);
  const messages = state.messages[id];
  const peer = conversation?.peers[0];
  const rows = useMemo(() => buildRows(messages ?? []), [messages]);

  useEffect(() => {
    void chat.openConversation(id);
    return () => chat.closeConversation();
  }, [chat, id]);

  const onRetry = useCallback((m: LocalMessage) => chat.retry(id, m.clientMsgId), [chat, id]);
  const onOpenImage = useCallback((m: LocalMessage) => {
    const image = imagePayload(m);
    if (image) setViewing({ url: image.mediaUrl, width: image.width, height: image.height });
  }, []);

  // Photo pehle upload (net chahiye), phir message outbox se — upload fail ho to yahin bata do
  const sendPhoto = async () => {
    setPhotoError(null);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return;
    const a = result.assets[0];
    setAttaching(true);
    try {
      const uploaded = await uploadPhoto(api, {
        uri: a.uri,
        width: a.width,
        height: a.height,
        mimeType: a.mimeType,
        fileName: a.fileName,
        file: a.file,
      });
      chat.sendImage(id, {
        mediaUrl: uploaded.url,
        // Kuch browsers size nahi batate — tab 4:3 maan lo
        width: uploaded.width ?? 800,
        height: uploaded.height ?? 600,
      });
    } catch (e) {
      setPhotoError(
        e instanceof Error && /JPG|PNG|WEBP/.test(e.message)
          ? e.message
          : "Couldn't send the photo. Check your connection and try again.",
      );
    } finally {
      setAttaching(false);
    }
  };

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
          headerRight: () => (
            <Pressable
              onPress={() => router.push(`/report?conversationId=${id}`)}
              accessibilityRole="button"
              accessibilityLabel="Report user"
              hitSlop={10}
              style={styles.headerButton}
            >
              <Ionicons name="flag-outline" size={20} color={colors.headerText} />
            </Pressable>
          ),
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
              onOpenImage={onOpenImage}
            />
          )
        }
        onEndReached={() => void chat.loadOlder(id)}
        onEndReachedThreshold={0.3}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
      />
      <View style={{ paddingBottom: insets.bottom }}>
        {photoError && (
          <Text style={styles.photoError} accessibilityRole="alert">
            {photoError}
          </Text>
        )}
        {peer?.deleted ? (
          // WhatsApp jaisa: deleted account ko reply nahi (server bhi mana karta hai)
          <Text style={styles.closedNote}>
            This account has been deleted. You can't reply to this chat.
          </Text>
        ) : (
          <ChatInputBar
            onSend={(text) => chat.sendText(id, text)}
            onTyping={(t) => chat.setTyping(id, t)}
            onAttach={() => void sendPhoto()}
            attaching={attaching}
          />
        )}
      </View>
      <PhotoGallery
        photos={viewing ? [viewing] : []}
        startIndex={viewing ? 0 : null}
        onClose={() => setViewing(null)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.chatBackground },
  list: { paddingVertical: 8 },
  headerButton: { paddingHorizontal: spacing.sm },
  closedNote: {
    textAlign: 'center',
    color: colors.textMuted,
    fontSize: 14,
    padding: spacing.lg,
    backgroundColor: colors.surface,
  },
  photoError: {
    marginHorizontal: spacing.md,
    marginTop: spacing.xs,
    fontSize: 13,
    color: colors.danger,
  },
});
