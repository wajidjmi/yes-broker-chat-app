import type { LocalMessage, TickStatus } from '@yes-broker/chat-core';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatTime } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';
import { MessageTicks } from './message-ticks';

interface Props {
  message: LocalMessage;
  isMine: boolean;
  /** Sirf apne messages ke liye */
  tick?: TickStatus;
  onRetry?: (message: LocalMessage) => void;
}

const NBSP = ' ';

function MessageBubbleBase({ message, isMine, tick, onRetry }: Props) {
  const failed = tick === 'failed';
  return (
    <View style={[styles.row, isMine ? styles.rowMine : styles.rowTheirs]}>
      <Pressable
        disabled={!failed}
        onPress={() => onRetry?.(message)}
        accessibilityHint={failed ? 'Dobara bhejne ke liye tap karo' : undefined}
        style={[styles.bubble, isMine ? styles.mine : styles.theirs]}
      >
        <Text style={styles.body}>
          {message.body}
          {/* Time (+ ticks) ke liye jagah, taaki text uske neeche na aaye (WhatsApp jaisa).
              Non-breaking spaces — web pe normal spaces collapse ho jaate hain. */}
          <Text style={styles.spacer}>{NBSP.repeat(isMine ? 22 : 14)}</Text>
        </Text>
        <View style={styles.meta}>
          <Text style={styles.time}>{formatTime(message.createdAt)}</Text>
          {isMine && tick && <MessageTicks status={tick} />}
        </View>
      </Pressable>
      {failed && <Text style={styles.failed}>Nahi gaya — tap karke dobara bhejo</Text>}
    </View>
  );
}

/** Lambi chat mein har naye message pe saare bubbles re-render na hon */
export const MessageBubble = memo(MessageBubbleBase);

const styles = StyleSheet.create({
  row: { paddingHorizontal: spacing.md, marginVertical: 2, maxWidth: '100%' },
  rowMine: { alignItems: 'flex-end' },
  rowTheirs: { alignItems: 'flex-start' },
  bubble: {
    maxWidth: '80%',
    borderRadius: radius.bubble,
    paddingHorizontal: spacing.sm + 1,
    paddingTop: 6,
    paddingBottom: 8,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 1,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  mine: { backgroundColor: colors.bubbleMine, borderTopRightRadius: 2 },
  theirs: { backgroundColor: colors.bubbleTheirs, borderTopLeftRadius: 2 },
  body: { fontSize: 15.5, lineHeight: 21, color: colors.text },
  spacer: { fontSize: 11 },
  meta: {
    position: 'absolute',
    right: 7,
    bottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  time: { fontSize: 11, color: colors.textMuted },
  failed: { fontSize: 11, color: colors.danger, marginTop: 2 },
});
