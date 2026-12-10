import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '@/theme';

export interface Choice<T extends string | number> {
  value: T;
  label: string;
}

interface Props<T extends string | number> {
  options: readonly Choice<T>[];
  value: T | null;
  onChange: (value: T) => void;
  /** Barabar width ke boxes (BHK jaise); na do to chips wrap hote hain */
  columns?: number;
  label?: string;
}

/** Ek option chuno — design ka mint "selected" chip */
export function ChoiceChips<T extends string | number>({
  options,
  value,
  onChange,
  columns,
  label,
}: Props<T>) {
  return (
    <View
      style={columns ? [styles.grid, { gap: 6 }] : styles.wrap}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={o.label}
            style={[
              styles.chip,
              columns
                ? { width: `${100 / columns - 2}%`, borderRadius: 10, alignItems: 'center' }
                : null,
              selected && styles.selected,
            ]}
          >
            <Text style={[styles.text, selected && styles.selectedText]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  chip: {
    backgroundColor: colors.inputBackground,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  selected: {
    backgroundColor: colors.mint,
    borderWidth: 1,
    borderColor: colors.primary,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  text: { fontSize: 14, color: colors.text },
  selectedText: { color: colors.mintText, fontWeight: '700' },
});
