import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth, useSession } from '@/auth/auth-context';
import { useChatState } from '@/chat/chat-context';
import { AppHeader } from '@/components/app-header';
import { ChatListItem } from '@/components/chat-list-item';
import { ConnectionBanner } from '@/components/connection-banner';
import { colors, spacing } from '@/theme';

export default function ChatsScreen() {
  const router = useRouter();
  const { signOut } = useAuth();
  const { user } = useSession();
  const { conversations, typing, connection } = useChatState();

  const open = useCallback((id: string) => router.push(`/chat/${id}`), [router]);

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Chats"
        right={
          <Pressable
            onPress={signOut}
            accessibilityRole="button"
            accessibilityLabel="Logout"
            hitSlop={12}
          >
            <Ionicons name="log-out-outline" size={24} color={colors.headerText} />
          </Pressable>
        }
      />
      <ConnectionBanner state={connection} />
      <FlatList
        data={conversations}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => (
          <ChatListItem
            conversation={item}
            myUserId={user.id}
            isTyping={(typing[item.id]?.length ?? 0) > 0}
            onPress={open}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No chats yet</Text>
            <Text style={styles.emptyText}>
              Tap &quot;Chat&quot; on a listing, or use the chat button below to message a phone
              number
            </Text>
          </View>
        }
      />
      <Pressable
        onPress={() => router.push('/new-chat')}
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
        accessibilityLabel="New chat"
      >
        <Ionicons name="chatbubble-ellipses" size={24} color={colors.headerText} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 80 },
  empty: { padding: spacing.xl * 2, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: colors.text },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: 'center' },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.xl,
    width: 58,
    height: 58,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
});
