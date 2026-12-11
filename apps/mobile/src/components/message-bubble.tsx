import type { LocalMessage, TickStatus } from '@yes-broker/chat-core';
import { imagePayload, type ImagePayload } from '@yes-broker/schemas';
import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatTime } from '@/lib/format';
import { resolveMediaUrl } from '@/lib/media';
import { colors, radius, spacing } from '@/theme';
import { MessageTicks } from './message-ticks';

interface Props {
  message: LocalMessage;
  isMine: boolean;
  /** Sirf apne messages ke liye */
  tick?: TickStatus;
  onRetry?: (message: LocalMessage) => void;
  /** Photo pe tap → poori screen pe */
  onOpenImage?: (message: LocalMessage) => void;
}

const PHOTO_WIDTH = 240;

/** Bubble mein photo ka size: chaudai fix, lambai photo ke ratio se (bahut lambi / chapti nahi) */
export function photoBoxSize({ width, height }: ImagePayload) {
  const h = Math.round((PHOTO_WIDTH * height) / width);
  return { width: PHOTO_WIDTH, height: Math.min(320, Math.max(140, h)) };
}

const NBSP = ' ';

function MessageBubbleBase({ message, isMine, tick, onRetry, onOpenImage }: Props) {
  const failed = tick === 'failed';
  const image = imagePayload(message);
  const meta = (
    <>
      <Text style={[styles.time, image && !message.body && styles.onPhoto]}>
        {formatTime(message.createdAt)}
      </Text>
      {isMine && tick && <MessageTicks status={tick} />}
    </>
  );

  if (image) {
    return (
      <View style={[styles.row, isMine ? styles.rowMine : styles.rowTheirs]}>
        <Pressable
          onPress={() => (failed ? onRetry?.(message) : onOpenImage?.(message))}
          accessibilityRole="button"
          accessibilityLabel={message.body ? `Photo: ${message.body}` : 'Photo'}
          accessibilityHint={failed ? 'Tap to resend' : 'Tap to view full screen'}
          style={[styles.bubble, styles.photoBubble, isMine ? styles.mine : styles.theirs]}
        >
          <Image
            source={{ uri: resolveMediaUrl(image.mediaUrl) }}
            style={[styles.photo, photoBoxSize(image)]}
            contentFit="cover"
            transition={150}
          />
          {message.body ? (
            <Text style={[styles.body, styles.caption]}>
              {message.body}
              <Text style={styles.spacer}>{NBSP.repeat(isMine ? 22 : 14)}</Text>
            </Text>
          ) : null}
          <View style={[styles.meta, !message.body && styles.metaOnPhoto]}>{meta}</View>
        </Pressable>
        {failed && <Text style={styles.failed}>Not sent — tap to retry</Text>}
      </View>
    );
  }

  return (
    <View style={[styles.row, isMine ? styles.rowMine : styles.rowTheirs]}>
      <Pressable
        disabled={!failed}
        onPress={() => onRetry?.(message)}
        accessibilityHint={failed ? 'Tap to resend' : undefined}
        style={[styles.bubble, isMine ? styles.mine : styles.theirs]}
      >
        <Text style={styles.body}>
          {message.body}
          {/* Time (+ ticks) ke liye jagah, taaki text uske neeche na aaye (WhatsApp jaisa).
              Non-breaking spaces — web pe normal spaces collapse ho jaate hain. */}
          <Text style={styles.spacer}>{NBSP.repeat(isMine ? 22 : 14)}</Text>
        </Text>
        <View style={styles.meta}>{meta}</View>
      </Pressable>
      {failed && <Text style={styles.failed}>Not sent — tap to retry</Text>}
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
  photoBubble: { padding: 3, paddingTop: 3, paddingBottom: 3 },
  photo: { borderRadius: radius.bubble - 2, backgroundColor: colors.border },
  caption: { paddingHorizontal: 6, paddingTop: 4, paddingBottom: 2 },
  metaOnPhoto: {
    right: 8,
    bottom: 8,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 9,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  onPhoto: { color: '#fff' },
  failed: { fontSize: 11, color: colors.danger, marginTop: 2 },
});
