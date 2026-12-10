import Ionicons from '@expo/vector-icons/Ionicons';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CITY_PRESETS, type CityPreset } from '@/lib/places';
import { colors, spacing } from '@/theme';

export type CityChoice = { kind: 'all' } | { kind: 'near' } | { kind: 'city'; city: CityPreset };

interface Props {
  visible: boolean;
  onClose: () => void;
  onPick: (choice: CityChoice) => void;
}

/** Home ke upar "Aapki location" dabane pe: Sab jagah / Mere paas / city */
export function CityPicker({ visible, onClose, onPick }: Props) {
  const insets = useSafeAreaInsets();
  const pick = (c: CityChoice) => {
    onPick(c);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
        <View style={styles.handle} />
        <Text style={styles.title}>Show listings in</Text>
        <Pressable
          style={styles.row}
          onPress={() => pick({ kind: 'near' })}
          accessibilityRole="button"
        >
          <Ionicons name="navigate" size={20} color={colors.primary} />
          <Text style={[styles.rowText, { color: colors.primary, fontWeight: '600' }]}>
            Near me (25 km)
          </Text>
        </Pressable>
        <Pressable
          style={styles.row}
          onPress={() => pick({ kind: 'all' })}
          accessibilityRole="button"
        >
          <Ionicons name="globe-outline" size={20} color={colors.textMuted} />
          <Text style={styles.rowText}>Everywhere</Text>
        </Pressable>
        <FlatList
          data={CITY_PRESETS}
          keyExtractor={(c) => c.name}
          style={{ maxHeight: 360 }}
          renderItem={({ item }) => (
            <Pressable
              style={styles.row}
              onPress={() => pick({ kind: 'city', city: item })}
              accessibilityRole="button"
            >
              <Ionicons name="location-outline" size={20} color={colors.textMuted} />
              <Text style={styles.rowText}>{item.name}</Text>
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(17,27,33,0.4)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 10,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D7DB',
    alignSelf: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    color: colors.text,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: spacing.lg,
    paddingVertical: 13,
  },
  rowText: { fontSize: 16, color: colors.text },
});
