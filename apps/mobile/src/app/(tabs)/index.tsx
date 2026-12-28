import Ionicons from '@expo/vector-icons/Ionicons';
import { ApiError } from '@yes-broker/api-client';
import {
  compactPrice,
  formatPrice,
  type FeedCategory,
  type ListingCard as Listing,
} from '@yes-broker/schemas';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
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
import { ListingRow } from '@/components/listing-row';
import { MapView } from '@/components/map/map-view';
import type { MapPin } from '@/components/map/map-html';
import { getCurrentPlace } from '@/lib/places';
import { useDebounced } from '@/lib/use-debounced';
import { useListingsFeed, type FeedFilters } from '@/lib/use-listings-feed';
import { colors, spacing } from '@/theme';

type Place = { label: string; filters: Pick<FeedFilters, 'city' | 'lat' | 'lng'> };
const EVERYWHERE: Place = { label: 'Everywhere', filters: {} };
/** Koi listing na ho to poora India */
const INDIA_CENTER = { lat: 22.5, lng: 79 };

const toPin = (l: Listing): MapPin => ({
  id: l.id,
  lat: l.location.lat,
  lng: l.location.lng,
  label: compactPrice(l.price, l.listingType),
  title: `${l.title}, ${formatPrice(l.price, l.listingType)}`,
});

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
  const [view, setView] = useState<'list' | 'map'>('list');
  const [selected, setSelected] = useState<Listing | null>(null);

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

  const openListing = useCallback((l: Listing) => router.push(`/listing/${l.id}`), [router]);

  const pins = useMemo(() => feed.items.map(toPin), [feed.items]);
  // Pins badle (filter / load more) to map naya banta hai — wahi listings ho to wahi map
  const mapKey = pins.map((p) => p.id).join(',');
  const toggleView = () => {
    setSelected(null);
    setView((v) => (v === 'list' ? 'map' : 'list'));
  };

  const mapBody = (
    <View style={styles.mapWrap}>
      <View style={styles.mapHead}>
        <CategoryRow value={category} onChange={setCategory} />
        <Text style={styles.caption}>
          {feed.loading
            ? 'Loading…'
            : pins.length
              ? `${pins.length} ${pins.length === 1 ? 'listing' : 'listings'} on the map · tap a price`
              : 'No listings here yet'}
        </Text>
      </View>
      <MapView
        key={mapKey || 'empty'}
        config={{
          center: pins[0] ?? INDIA_CENTER,
          zoom: pins.length ? 13 : 4,
          pins,
        }}
        onEvent={(e) => {
          if (e.type === 'pin') setSelected(feed.items.find((l) => l.id === e.id) ?? null);
        }}
        style={styles.map}
        accessibilityLabel="Map of listings"
      />
      {selected && (
        <View style={styles.preview}>
          <ListingRow listing={selected} onPress={openListing} />
          <Pressable
            onPress={() => setSelected(null)}
            accessibilityRole="button"
            accessibilityLabel="Close preview"
            hitSlop={10}
            style={styles.previewClose}
          >
            <Ionicons name="close" size={18} color={colors.text} />
          </Pressable>
        </View>
      )}
    </View>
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
            placeholder="Area, project or landmark"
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
          <Pressable
            onPress={toggleView}
            accessibilityRole="button"
            accessibilityLabel={view === 'list' ? 'Map view' : 'List view'}
            hitSlop={8}
            style={styles.viewToggle}
          >
            <Ionicons
              name={view === 'list' ? 'map-outline' : 'list-outline'}
              size={18}
              color={colors.primary}
            />
            <Text style={styles.viewToggleText}>{view === 'list' ? 'Map' : 'List'}</Text>
          </Pressable>
        </View>
      </View>

      {view === 'map' ? (
        mapBody
      ) : (
        <FlatList
          data={feed.items}
          keyExtractor={(l) => l.id}
          renderItem={({ item }) => (
            <ListingCard
              listing={item}
              isMine={item.postedBy.id === user.id}
              onChat={startChat}
              onPress={openListing}
            />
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
      )}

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
  viewToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 10,
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
  },
  viewToggleText: { fontSize: 13, fontWeight: '600', color: colors.primary },
  mapWrap: { flex: 1 },
  mapHead: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: 4 },
  map: { flex: 1 },
  preview: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: 14,
    overflow: 'hidden',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  previewClose: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.inputBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
