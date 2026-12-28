import { tickStatus } from '@yes-broker/chat-core';
import { messagePreview, type ConversationSummary } from '@yes-broker/schemas';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { displayName, formatListTime } from '@/lib/format';
import { colors, spacing } from '@/theme';
import { Avatar } from './avatar';
import { MessageTicks } from './message-ticks';

interface Props {
  conversation: ConversationSummary;
  myUserId: string;
  isTyping: boolean;
  onPress: (conversationId: string) => void;
}

function ChatListItemBase({ conversation, myUserId, isTyping, onPress }: Props) {
  const peer = conversation.peers[0];
  if (!peer) return null;
  const last = conversation.lastMessage;
  const unread = conversation.unreadCount > 0;
  const mine = last?.senderId === myUserId;

  return (
    <Pressable
      onPress={() => onPress(conversation.id)}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.inputBackground }]}
      accessibilityRole="button"
      accessibilityLabel={`Chat with ${displayName(peer)}${unread ? `, ${conversation.unreadCount} unread` : ''}`}
    >
      <Avatar user={peer} />
      <View style={styles.content}>
        <View style={styles.line}>
          <Text style={styles.name} numberOfLines={1}>
            {displayName(peer)}
          </Text>
          {last && (
            <Text style={[styles.time, unread && { color: colors.accent }]}>
              {formatListTime(last.createdAt)}
            </Text>
          )}
        </View>
        <View style={styles.line}>
          <View style={styles.preview}>
            {isTyping ? (
              <Text style={[styles.previewText, { color: colors.accent }]}>typing…</Text>
            ) : (
              <>
                {mine && last && <MessageTicks status={tickStatus({ ...last }, conversation)} />}
                <Text style={styles.previewText} numberOfLines={1}>
                  {last ? messagePreview(last) : 'Start chatting'}
                </Text>
              </>
            )}
          </View>
          {unread && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{conversation.unreadCount}</Text>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

export const ChatListItem = memo(ChatListItemBase);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
    backgroundColor: colors.surface,
  },
  content: { flex: 1, gap: 3 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  name: { flex: 1, fontSize: 17, fontWeight: '600', color: colors.text },
  time: { fontSize: 12, color: colors.textMuted },
  preview: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 3 },
  previewText: { flex: 1, fontSize: 14.5, color: colors.textMuted },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  badgeText: { color: colors.headerText, fontSize: 12, fontWeight: '700' },
});
