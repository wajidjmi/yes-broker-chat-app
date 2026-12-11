import Ionicons from '@expo/vector-icons/Ionicons';
import {
  formatPrice,
  LISTING_SORT_LABELS,
  LISTING_SORTS,
  PROPERTY_TYPE_LABELS,
  PROPERTY_TYPES,
  USER_ROLE_LABELS,
} from '@yes-broker/schemas';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { parseNumber } from '@/lib/post-draft';
import {
  emptyFilters,
  POSTER_ROLES,
  SEARCH_FOR,
  SEARCH_FOR_LABELS,
  type SearchFilters,
} from '@/lib/search-filters';
import { colors, spacing } from '@/theme';
import { ChoiceChips, MultiChoiceChips, type Choice } from './choice-chips';
import { PrimaryButton, SwitchRow, TextField } from './form';

const BHK_OPTIONS: Choice<number>[] = [0, 1, 2, 3, 4, 5].map((n) => ({
  value: n,
  label: n === 0 ? '1RK' : n === 5 ? '5+' : `${n}`,
}));

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

const priceHint = (text: string) => {
  const n = parseNumber(text);
  return n && Number.isFinite(n) ? formatPrice(n, 'sale') : null;
};

interface Props {
  visible: boolean;
  value: SearchFilters;
  onClose: () => void;
  onApply: (filters: SearchFilters) => void;
}

/** Search C jaisa poora filter panel (Search A ke "Filters" button se) */
export function FilterSheet({ visible, value, onClose, onApply }: Props) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);
  const set = (patch: Partial<SearchFilters>) => setDraft((d) => ({ ...d, ...patch }));
  const minHint = priceHint(draft.minPrice);
  const maxHint = priceHint(draft.maxPrice);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close filters"
            hitSlop={10}
          >
            <Ionicons name="close" size={26} color={colors.text} />
          </Pressable>
          <Text style={styles.headerTitle} accessibilityRole="header">
            Filters
          </Text>
          <Pressable
            onPress={() => setDraft(emptyFilters())}
            accessibilityRole="button"
            hitSlop={10}
          >
            <Text style={styles.reset}>Reset</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          <Section title="Looking to">
            <ChoiceChips
              label="Looking to"
              options={SEARCH_FOR.map((v) => ({ value: v, label: SEARCH_FOR_LABELS[v] }))}
              value={draft.for}
              onChange={(v) => set({ for: v })}
              columns={4}
            />
          </Section>
          <Section title="Property type">
            <MultiChoiceChips
              label="Property type"
              options={PROPERTY_TYPES.map((t) => ({ value: t, label: PROPERTY_TYPE_LABELS[t] }))}
              values={draft.propertyTypes}
              onChange={(propertyTypes) => set({ propertyTypes })}
            />
          </Section>
          <Section title="BHK">
            <MultiChoiceChips
              label="BHK"
              options={BHK_OPTIONS}
              values={draft.bhk}
              onChange={(bhk) => set({ bhk })}
              columns={6}
            />
          </Section>
          <Section title="Budget (₹)">
            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Min budget"
                  value={draft.minPrice}
                  onChangeText={(minPrice) => set({ minPrice })}
                  keyboardType="number-pad"
                  placeholder="10000000"
                />
                {minHint && <Text style={styles.hint}>{minHint}</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Max budget"
                  value={draft.maxPrice}
                  onChangeText={(maxPrice) => set({ maxPrice })}
                  keyboardType="number-pad"
                  placeholder="20000000"
                />
                {maxHint && <Text style={styles.hint}>{maxHint}</Text>}
              </View>
            </View>
          </Section>
          <Section title="Area (sqft)">
            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Min area"
                  value={draft.minArea}
                  onChangeText={(minArea) => set({ minArea })}
                  keyboardType="number-pad"
                  placeholder="1200"
                />
              </View>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Max area"
                  value={draft.maxArea}
                  onChangeText={(maxArea) => set({ maxArea })}
                  keyboardType="number-pad"
                  placeholder="2000"
                />
              </View>
            </View>
          </Section>
          <Section title="Posted by">
            <MultiChoiceChips
              label="Posted by"
              options={POSTER_ROLES.map((r) => ({ value: r, label: USER_ROLE_LABELS[r] }))}
              values={draft.postedBy}
              onChange={(postedBy) => set({ postedBy })}
            />
          </Section>
          <SwitchRow
            label="Ready to move only"
            value={draft.readyToMove}
            onChange={(readyToMove) => set({ readyToMove })}
          />
          <Section title="Sort by">
            <ChoiceChips
              label="Sort by"
              options={LISTING_SORTS.map((s) => ({ value: s, label: LISTING_SORT_LABELS[s] }))}
              value={draft.sort}
              onChange={(sort) => set({ sort })}
            />
          </Section>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
          <PrimaryButton
            title="Show results"
            onPress={() => {
              onApply(draft);
              onClose();
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: '700', color: colors.text },
  reset: { fontSize: 15, color: colors.primary, fontWeight: '600' },
  body: { padding: spacing.lg, gap: 20, paddingBottom: 40 },
  section: { gap: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  row2: { flexDirection: 'row', gap: spacing.md },
  hint: { fontSize: 12, color: colors.primary, marginTop: 4 },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
