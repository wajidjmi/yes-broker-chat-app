import Ionicons from '@expo/vector-icons/Ionicons';
import { ApiError } from '@yes-broker/api-client';
import type { FeedCategory, ListingCard as Listing } from '@yes-broker/schemas';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useSession } from '@/auth/auth-context';
import { useChatClient } from '@/chat/chat-context';
import { CategoryRow } from '@/components/category-row';
import { CityPicker, type CityChoice } from '@/components/city-picker';
import { PrimaryButton } from '@/components/form';
import { ListingCard } from '@/components/listing-card';
import { getCurrentPlace } from '@/lib/places';
import { useListingsFeed, type FeedFilters } from '@/lib/use-listings-feed';
import { colors, spacing } from '@/theme';

type Place = { label: string; filters: Pick<FeedFilters, 'city' | 'lat' | 'lng'> };
const EVERYWHERE: Place = { label: 'Everywhere', filters: {} };

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

/** Home B — photo card feed */
export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { api } = useAuth();
  const { user } = useSession();
  const chat = useChatClient();

  const [place, setPlace] = useState<Place>(EVERYWHERE);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [category, setCategory] = useState<FeedCategory | null>(null);
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim(), 300);
  const [notice, setNotice] = useState<string | null>(null);
  const [startingChat, setStartingChat] = useState<string | null>(null);

  const filters = useMemo<FeedFilters>(
    () => ({ ...place.filters, ...(category && { category }), ...(q && { q }) }),
    [place, category, q],
  );
  const feed = useListingsFeed(api, filters);

  // Post karke wapas aaye → nayi listing dikhe
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void feed.refresh();
      // Sirf focus pe chalna hai, feed badalne pe nahi
    }, []),
  );

  const pickPlace = async (choice: CityChoice) => {
    setNotice(null);
    if (choice.kind === 'all') return setPlace(EVERYWHERE);
    if (choice.kind === 'city')
      return setPlace({ label: choice.city.name, filters: { city: choice.city.name } });
    try {
      const here = await getCurrentPlace();
      setPlace({ label: here.locality ?? 'Near me', filters: { lat: here.lat, lng: here.lng } });
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Couldn't get your location");
    }
  };

  const startChat = useCallback(
    async (listing: Listing) => {
      setStartingChat(listing.id);
      setNotice(null);
      try {
        const conversation = await api.startConversation({ listingId: listing.id });
        chat.addConversation(conversation);
        router.push(`/chat/${conversation.id}`);
      } catch (e) {
        setNotice(e instanceof ApiError ? e.message : "Couldn't start the chat");
      } finally {
        setStartingChat(null);
      }
    },
    [api, chat, router],
  );

  const header = (
    <View>
      <CategoryRow value={category} onChange={setCategory} />
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>
          {place.filters.lat !== undefined ? 'New near you' : 'New listings'}
        </Text>
        {startingChat && <ActivityIndicator color={colors.primary} />}
      </View>
      {notice && <Text style={styles.notice}>{notice}</Text>}
    </View>
  );

  return (
    <View style={styles.screen}>
      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.locationRow}>
          <Pressable
            onPress={() => setPickerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Location: ${place.label}. Change`}
            style={{ gap: 2 }}
          >
            <Text style={styles.caption}>Your location</Text>
            <View style={styles.placeRow}>
              <Ionicons name="location" size={18} color={colors.primary} />
              <Text style={styles.place} numberOfLines={1}>
                {place.label}
              </Text>
              <Ionicons name="chevron-down" size={16} color={colors.text} />
            </View>
          </Pressable>
          <Text style={styles.hello} numberOfLines={1}>
            {user.name ? `Hi, ${user.name.split(' ')[0]}` : ''}
          </Text>
        </View>
        <View style={styles.search}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Area, project ya landmark"
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            accessibilityLabel="Search listings"
            returnKeyType="search"
          />
          {!!search && (
            <Pressable onPress={() => setSearch('')} accessibilityLabel="Clear search" hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
      </View>

      <FlatList
        data={feed.items}
        keyExtractor={(l) => l.id}
        renderItem={({ item }) => (
          <ListingCard listing={item} isMine={item.postedBy.id === user.id} onChat={startChat} />
        )}
        ListHeaderComponent={header}
        ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
        contentContainerStyle={styles.list}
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
          ) : feed.error ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>{feed.error}</Text>
              <PrimaryButton title="Try again" onPress={() => void feed.refresh()} />
            </View>
          ) : (
            <View style={styles.empty}>
              <Ionicons name="home-outline" size={40} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>No listings yet</Text>
              <Text style={styles.emptyText}>
                {q || category || place !== EVERYWHERE ? 'Try another filter, or post ' : 'Post '}
                the first listing
              </Text>
              <PrimaryButton title="Post a property" onPress={() => router.push('/post')} />
            </View>
          )
        }
      />

      <CityPicker
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={(c) => void pickPlace(c)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.screen },
  top: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  caption: { fontSize: 12, color: colors.textMuted },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: 240 },
  place: { fontSize: 17, fontWeight: '700', color: colors.text, flexShrink: 1 },
  hello: { fontSize: 13, color: colors.textMuted, flexShrink: 1 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.inputBackground,
    borderRadius: 24,
    paddingHorizontal: 16,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 11, color: colors.text },
  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 8,
  },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  notice: {
    backgroundColor: colors.banner,
    color: colors.text,
    borderRadius: 10,
    overflow: 'hidden',
    padding: 10,
    fontSize: 13,
    marginBottom: 10,
  },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  empty: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 48,
    paddingHorizontal: spacing.lg,
  },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: colors.text, textAlign: 'center' },
  emptyText: { fontSize: 14, color: colors.textMuted, textAlign: 'center' },
});
