import type { ConnectionState } from '@yes-broker/chat-core';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '@/theme';

/** Net gaya to user ko pata chale ki messages ruke hain (aur apne aap jayenge) */
export function ConnectionBanner({ state }: { state: ConnectionState }) {
  if (state === 'online') return null;
  return (
    <View style={styles.banner} accessibilityLiveRegion="polite">
      <Text style={styles.text}>Connecting… messages net aate hi apne aap chale jayenge</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.banner,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
  },
  text: { fontSize: 12.5, color: colors.text, textAlign: 'center' },
});
