import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '@/theme';

/** Wizard ke upar: 5 bars + naam (Type · Details · Price · Location · Photos) */
export function StepProgress({ labels, current }: { labels: string[]; current: number }) {
  return (
    <View
      style={styles.wrap}
      accessibilityLabel={`Step ${current + 1} of ${labels.length}: ${labels[current]}`}
    >
      <View style={styles.row}>
        {labels.map((l, i) => (
          <View key={l} style={[styles.bar, i <= current && styles.barDone]} />
        ))}
      </View>
      <View style={styles.row}>
        {labels.map((l, i) => (
          <Text
            key={l}
            style={[
              styles.label,
              i < current && styles.labelDone,
              i === current && styles.labelCurrent,
            ]}
          >
            {l}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
    paddingHorizontal: spacing.lg,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  row: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.border },
  barDone: { backgroundColor: colors.primary },
  label: { flex: 1, fontSize: 11, color: colors.textMuted },
  labelDone: { color: colors.primary },
  labelCurrent: { color: colors.primary, fontWeight: '700' },
});
