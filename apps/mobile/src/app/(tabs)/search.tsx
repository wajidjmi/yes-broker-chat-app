import Ionicons from '@expo/vector-icons/Ionicons';
import type { ListingCard } from '@yes-broker/schemas';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/auth-context';
import { FilterSheet } from '@/components/filter-sheet';
import { PrimaryButton } from '@/components/form';
import { ListingRow } from '@/components/listing-row';
import {
  activeChips,
  emptyFilters,
  sortLabel,
  toFeedQuery,
  type SearchFilters,
} from '@/lib/search-filters';
import { useDebounced } from '@/lib/use-debounced';
import { useListingsFeed } from '@/lib/use-listings-feed';
import { colors, spacing } from '@/theme';

/** Search A — list + filter chips */
export default function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { api } = useAuth();
  const [text, setText] = useState('');
  const q = useDebounced(text, 300);
  const [filters, setFilters] = useState<SearchFilters>(emptyFilters);
  const [sheetOpen, setSheetOpen] = useState(false);

  const query = useMemo(() => toFeedQuery(filters, q), [filters, q]);
  const feed = useListingsFeed(api, query);
  const chips = activeChips(filters);
  const open = useCallback((l: ListingCard) => router.push(`/listing/${l.id}`), [router]);

  return (
    <View style={styles.screen}>
      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.search}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Locality, project or city"
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            accessibilityLabel="Search properties"
            returnKeyType="search"
          />
          {!!text && (
            <Pressable onPress={() => setText('')} accessibilityLabel="Clear search" hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          <Pressable
            onPress={() => setSheetOpen(true)}
            style={styles.filtersBtn}
            accessibilityRole="button"
            accessibilityLabel={chips.length ? `Filters, ${chips.length} applied` : 'Filters'}
          >
            <Ionicons name="options-outline" size={16} color={colors.headerText} />
            <Text style={styles.filtersText}>
              {chips.length ? `Filters · ${chips.length}` : 'Filters'}
            </Text>
          </Pressable>
          {chips.map((c) => (
            <Pressable
              key={c.key}
              onPress={() => setFilters(c.clear)}
              style={styles.chip}
              accessibilityRole="button"
              accessibilityLabel={`Remove filter ${c.label}`}
            >
              <Text style={styles.chipText}>{c.label}</Text>
              <Ionicons name="close" size={14} color={colors.mintText} />
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <View style={styles.countRow}>
        <Text style={styles.count}>
          {feed.total === null
            ? ' '
            : `${feed.total} ${feed.total === 1 ? 'property' : 'properties'} found`}
        </Text>
        <Pressable
          onPress={() => setSheetOpen(true)}
          style={styles.sort}
          accessibilityRole="button"
          accessibilityLabel={`Sort: ${sortLabel(filters.sort)}`}
        >
          <Text style={styles.sortText}>{`Sort: ${sortLabel(filters.sort)}`}</Text>
          <Ionicons name="chevron-down" size={14} color={colors.primary} />
        </Pressable>
      </View>

      <FlatList
        data={feed.items}
        keyExtractor={(l) => l.id}
        renderItem={({ item }) => <ListingRow listing={item} onPress={open} />}
        onEndReached={feed.loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={feed.refreshing}
            onRefresh={feed.refresh}
            tintColor={colors.primary}
          />
        }
        ListFooterComponent={
          feed.loadingMore ? (
            <ActivityIndicator color={colors.primary} style={{ margin: 16 }} />
          ) : undefined
        }
        ListEmptyComponent={
          feed.loading ? (
            <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 48 }} />
          ) : (
            <View style={styles.empty}>
              <Ionicons name="search-outline" size={40} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>
                {feed.error ?? 'No properties match your search'}
              </Text>
              {feed.error ? (
                <PrimaryButton title="Try again" onPress={() => void feed.refresh()} />
              ) : chips.length || q ? (
                <PrimaryButton
                  title="Clear search & filters"
                  onPress={() => {
                    setText('');
                    setFilters(emptyFilters());
                  }}
                />
              ) : null}
            </View>
          )
        }
      />

      <FilterSheet
        visible={sheetOpen}
        value={filters}
        onClose={() => setSheetOpen(false)}
        onApply={setFilters}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  top: {
    paddingHorizontal: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.inputBackground,
    borderRadius: 24,
    paddingHorizontal: 16,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 11, color: colors.text },
  chips: { gap: spacing.sm, alignItems: 'center' },
  filtersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filtersText: { color: colors.headerText, fontSize: 14, fontWeight: '600' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mint,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: { color: colors.mintText, fontSize: 14, fontWeight: '600' },
  countRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
  },
  count: { fontSize: 13, color: colors.textMuted },
  sort: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sortText: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  empty: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 48,
    paddingHorizontal: spacing.xl,
  },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: colors.text, textAlign: 'center' },
});
