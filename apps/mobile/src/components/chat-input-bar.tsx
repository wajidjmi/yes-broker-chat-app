import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, radius, spacing } from '@/theme';

interface Props {
  onSend: (text: string) => void;
  /** Har keystroke pe — parent throttle karta hai */
  onTyping?: (isTyping: boolean) => void;
  /** Photo bhejne ka button (gallery) — na do to button nahi dikhta */
  onAttach?: () => void;
  /** Photo upload ho rahi hai — button pe spinner */
  attaching?: boolean;
}

export function ChatInputBar({ onSend, onTyping, onAttach, attaching = false }: Props) {
  const [text, setText] = useState('');
  const canSend = text.trim().length > 0;

  const send = () => {
    if (!canSend) return;
    onSend(text.trim());
    setText('');
    onTyping?.(false);
  };

  return (
    <View style={styles.bar}>
      {onAttach && (
        <Pressable
          onPress={onAttach}
          disabled={attaching}
          style={({ pressed }) => [styles.attach, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel="Send photo"
          accessibilityState={{ busy: attaching, disabled: attaching }}
        >
          {attaching ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Ionicons name="image-outline" size={24} color={colors.textMuted} />
          )}
        </Pressable>
      )}
      <TextInput
        value={text}
        onChangeText={(t) => {
          setText(t);
          onTyping?.(t.length > 0);
        }}
        placeholder="Message"
        placeholderTextColor={colors.textMuted}
        multiline
        style={styles.input}
        accessibilityLabel="Type a message"
        // Web/desktop: Enter = send, Shift+Enter = nayi line
        onKeyPress={(e) => {
          const ev = e.nativeEvent as { key: string; shiftKey?: boolean };
          if (ev.key === 'Enter' && !ev.shiftKey) {
            (e as unknown as { preventDefault?: () => void }).preventDefault?.();
            send();
          }
        }}
      />
      <Pressable
        onPress={send}
        disabled={!canSend}
        style={({ pressed }) => [styles.send, { opacity: !canSend ? 0.5 : pressed ? 0.8 : 1 }]}
        accessibilityRole="button"
        accessibilityLabel="Send"
        testID="send-button"
      >
        <Ionicons name="send" size={20} color={colors.headerText} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-end', padding: spacing.sm, gap: spacing.sm },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 16,
    color: colors.text,
  },
  attach: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  send: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
