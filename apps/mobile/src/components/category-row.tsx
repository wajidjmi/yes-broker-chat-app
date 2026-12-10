import Ionicons from '@expo/vector-icons/Ionicons';
import { FEED_CATEGORIES, FEED_CATEGORY_LABELS, type FeedCategory } from '@yes-broker/schemas';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme';

const ICONS: Record<FeedCategory, keyof typeof Ionicons.glyphMap> = {
  buy: 'home-outline',
  rent: 'key-outline',
  plot: 'grid-outline',
  commercial: 'storefront-outline',
  pg: 'bed-outline',
};

/** Home B: Buy · Rent · Plot · Shop · PG. Dobara dabao to filter hat jaata hai. */
export function CategoryRow({
  value,
  onChange,
}: {
  value: FeedCategory | null;
  onChange: (c: FeedCategory | null) => void;
}) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {FEED_CATEGORIES.map((c) => {
        const selected = c === value;
        return (
          <Pressable
            key={c}
            onPress={() => onChange(selected ? null : c)}
            style={styles.item}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={FEED_CATEGORY_LABELS[c]}
          >
            <View style={[styles.icon, selected && styles.iconSelected]}>
              <Ionicons name={ICONS[c]} size={22} color={colors.primary} />
            </View>
            <Text style={[styles.label, selected && styles.labelSelected]}>
              {FEED_CATEGORY_LABELS[c]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 14, paddingBottom: 6 },
  item: { alignItems: 'center', gap: 6, width: 60 },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSelected: { backgroundColor: colors.mint, borderColor: colors.primary },
  label: { fontSize: 12, color: colors.text },
  labelSelected: { color: colors.primary, fontWeight: '700' },
});
