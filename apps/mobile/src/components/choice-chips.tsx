import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '@/theme';

export interface Choice<T extends string | number> {
  value: T;
  label: string;
}

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  role: 'radio' | 'checkbox';
  columns?: number;
}

/** Ek chip — single (radio) aur multi (checkbox) dono isi se */
function Chip({ label, selected, onPress, role, columns }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={role === 'radio' ? { selected } : { checked: selected }}
      accessibilityLabel={label}
      style={[
        styles.chip,
        columns ? { width: `${100 / columns - 2}%`, borderRadius: 10, alignItems: 'center' } : null,
        selected && styles.selected,
      ]}
    >
      <Text style={[styles.text, selected && styles.selectedText]}>{label}</Text>
    </Pressable>
  );
}

interface CommonProps<T extends string | number> {
  options: readonly Choice<T>[];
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
}: CommonProps<T> & { value: T | null; onChange: (value: T) => void }) {
  return (
    <View
      style={columns ? styles.grid : styles.wrap}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      {options.map((o) => (
        <Chip
          key={String(o.value)}
          label={o.label}
          selected={o.value === value}
          onPress={() => onChange(o.value)}
          role="radio"
          columns={columns}
        />
      ))}
    </View>
  );
}

/** Kai options chuno (filters: BHK 2 + 3, Flat + Builder floor) — dobara tap = hatao */
export function MultiChoiceChips<T extends string | number>({
  options,
  values,
  onChange,
  columns,
  label,
}: CommonProps<T> & { values: readonly T[]; onChange: (values: T[]) => void }) {
  return (
    <View style={columns ? styles.grid : styles.wrap} accessibilityLabel={label}>
      {options.map((o) => {
        const selected = values.includes(o.value);
        return (
          <Chip
            key={String(o.value)}
            label={o.label}
            selected={selected}
            onPress={() =>
              onChange(selected ? values.filter((v) => v !== o.value) : [...values, o.value])
            }
            role="checkbox"
            columns={columns}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 },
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
