import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '@/theme';

export function DaySeparator({ label }: { label: string }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'center',
    marginVertical: spacing.sm,
    backgroundColor: colors.daySeparator,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
  },
  text: { fontSize: 12, color: colors.textMuted, fontWeight: '500' },
});
