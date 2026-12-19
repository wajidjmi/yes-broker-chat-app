import Ionicons from '@expo/vector-icons/Ionicons';
import { ApiError } from '@yes-broker/api-client';
import {
  formatPrice,
  LISTING_STATUS_LABELS,
  postedAgo,
  USER_ROLE_LABELS,
  type ListingDetail,
} from '@yes-broker/schemas';
import { Image } from 'expo-image';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth, useSession } from '@/auth/auth-context';
import { useChatClient } from '@/chat/chat-context';
import { Avatar } from '@/components/avatar';
import { PrimaryButton } from '@/components/form';
import { PhotoGallery } from '@/components/photo-gallery';
import { MapView } from '@/components/map/map-view';
import { detailRows, mapsUrl } from '@/lib/listing-details';
import { resolveMediaUrl } from '@/lib/media';
import { canShare, shareListing } from '@/lib/share';
import { colors, spacing } from '@/theme';

function Action({
  icon,
  label,
  onPress,
  busy,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  busy?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => [styles.action, pressed && { backgroundColor: colors.mint }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {busy ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <Ionicons name={icon} size={22} color={colors.primary} />
      )}
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

function Block({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.block}>
      {title && <Text style={styles.blockTitle}>{title}</Text>}
      {children}
    </View>
  );
}

/** Photo grid: 1 photo = poori width; 2+ = badi + chhoti(yaan), "+N" baaki */
function PhotoGrid({ listing, onOpen }: { listing: ListingDetail; onOpen: (i: number) => void }) {
  const photos = listing.photos;
  if (!photos.length) {
    return (
      <View style={[styles.single, styles.placeholder]}>
        <Ionicons name="home-outline" size={42} color={colors.photoPlaceholderText} />
      </View>
    );
  }
  const tile = (i: number, style: object) => (
    <Pressable
      key={i}
      onPress={() => onOpen(i)}
      style={style}
      accessibilityRole="button"
      accessibilityLabel={`Open photo ${i + 1}`}
    >
      <Image
        source={{ uri: resolveMediaUrl(photos[i]!.url) }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />
      {i === 2 && photos.length > 3 && (
        <View style={styles.more}>
          <Text style={styles.moreText}>{`+${photos.length - 3}`}</Text>
        </View>
      )}
    </Pressable>
  );
  if (photos.length === 1) return tile(0, styles.single);
  return (
    <View style={styles.grid}>
      {tile(0, styles.main)}
      <View style={styles.side}>
        {tile(1, styles.sideTile)}
        {photos.length > 2 && tile(2, styles.sideTile)}
      </View>
    </View>
  );
}

/** Listing B — WhatsApp "info" jaisa */
export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { api } = useAuth();
  const { user } = useSession();
  const chat = useChatClient();
  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gallery, setGallery] = useState<number | null>(null);
  const [startingChat, setStartingChat] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [calling, setCalling] = useState(false);

  const load = () => {
    setError(null);
    api
      .getListing(id)
      .then(setListing)
      .catch((e) =>
        setError(
          e instanceof ApiError ? e.message : "Couldn't load this listing. Check your connection.",
        ),
      );
  };
  useEffect(load, [api, id]);

  // Edit se wapas aaye → nayi values dikhao (sirf apni listing; doosre ki dobara load = extra view)
  const navigation = useNavigation();
  const ownerId = listing?.postedBy.id;
  useEffect(() => {
    let left = false;
    const offBlur = navigation.addListener('blur', () => (left = true));
    const offFocus = navigation.addListener('focus', () => {
      if (left && ownerId === user.id) load();
      left = false;
    });
    return () => {
      offBlur();
      offFocus();
    };
  }, [navigation, ownerId, user.id]);

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
        <PrimaryButton title="Try again" onPress={load} />
      </View>
    );
  }
  if (!listing) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const mine = listing.postedBy.id === user.id;
  const startChat = async () => {
    setStartingChat(true);
    setNotice(null);
    try {
      const conversation = await api.startConversation({ listingId: listing.id });
      chat.addConversation(conversation);
      router.push(`/chat/${conversation.id}`);
    } catch (e) {
      setNotice(e instanceof ApiError ? e.message : "Couldn't start the chat");
    } finally {
      setStartingChat(false);
    }
  };

  // Masked call: number app tak kabhi nahi aata — server provider se dono ko jodta hai
  const call = async () => {
    setCalling(true);
    setNotice(null);
    try {
      setNotice((await api.callListing(listing.id)).message);
    } catch (e) {
      setNotice(e instanceof ApiError ? e.message : "Couldn't place the call. Please try again.");
    } finally {
      setCalling(false);
    }
  };

  return (
    <>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={{ paddingBottom: spacing.xl, gap: 8 }}
      >
        <Block>
          <PhotoGrid listing={listing} onOpen={setGallery} />
          <View style={styles.headline}>
            {listing.status !== 'active' && (
              <Text style={styles.closed}>{LISTING_STATUS_LABELS[listing.status]}</Text>
            )}
            <Text style={styles.price}>{formatPrice(listing.price, listing.listingType)}</Text>
            <Text style={styles.title}>{listing.title}</Text>
            <Text
              style={styles.muted}
            >{`${listing.locality}, ${listing.city} · ${postedAgo(listing.createdAt)}`}</Text>
          </View>
          <View style={styles.actions}>
            {!mine && (
              <Action
                icon="chatbubble-outline"
                label="Chat"
                onPress={() => void startChat()}
                busy={startingChat}
              />
            )}
            {!mine && (
              <Action icon="call-outline" label="Call" onPress={() => void call()} busy={calling} />
            )}
            <Action
              icon="location-outline"
              label="Map"
              onPress={() => void Linking.openURL(mapsUrl(listing))}
            />
            {canShare() && (
              <Action
                icon="share-social-outline"
                label="Share"
                onPress={() => void shareListing(listing)}
              />
            )}
          </View>
          {mine && (
            <View style={styles.mineRow}>
              <Text style={styles.mineNote}>This is your listing.</Text>
              <Pressable
                onPress={() => router.push(`/post?edit=${listing.id}`)}
                accessibilityRole="button"
                accessibilityLabel="Edit listing"
                hitSlop={8}
              >
                <Text style={styles.editLink}>Edit listing</Text>
              </Pressable>
            </View>
          )}
          {notice && <Text style={styles.notice}>{notice}</Text>}
        </Block>

        <Block title="Details">
          {detailRows(listing).map((r) => (
            <View key={r.label} style={styles.detailRow}>
              <Text style={styles.detailLabel}>{r.label}</Text>
              <Text style={styles.detailValue}>{r.value}</Text>
            </View>
          ))}
        </Block>

        <Block title="Address">
          <Text style={styles.body}>{listing.address}</Text>
          <Text
            style={styles.body}
          >{`${listing.locality}, ${listing.city} ${listing.pincode}`}</Text>
          {listing.landmark && <Text style={styles.muted}>{`Near ${listing.landmark}`}</Text>}
          <MapView
            key={listing.id}
            config={{ center: listing.location, zoom: 15, interactive: false }}
            style={styles.map}
            accessibilityLabel={`Map showing the property in ${listing.locality}`}
          />
          <Pressable
            onPress={() => void Linking.openURL(mapsUrl(listing))}
            accessibilityRole="button"
            hitSlop={8}
          >
            <Text style={styles.editLink}>Open in Google Maps</Text>
          </Pressable>
        </Block>

        {listing.description && (
          <Block title="About this property">
            <Text style={styles.body}>{listing.description}</Text>
          </Block>
        )}

        <Block title="Posted by">
          <View style={styles.poster}>
            <Avatar
              user={{ id: listing.postedBy.id, name: listing.postedBy.name, phone: '' }}
              size={44}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.posterName}>{listing.postedBy.name ?? 'Yes Broker user'}</Text>
              {listing.postedBy.role && (
                <Text style={styles.muted}>{USER_ROLE_LABELS[listing.postedBy.role]}</Text>
              )}
            </View>
          </View>
        </Block>
        {!mine && (
          <Pressable
            onPress={() => router.push(`/report?listingId=${listing.id}`)}
            accessibilityRole="button"
            accessibilityLabel="Report this listing"
            style={styles.reportRow}
            hitSlop={8}
          >
            <Ionicons name="flag-outline" size={18} color={colors.danger} />
            <Text style={styles.reportText}>Report this listing</Text>
          </Pressable>
        )}
      </ScrollView>
      <PhotoGallery photos={listing.photos} startIndex={gallery} onClose={() => setGallery(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.inputBackground },
  map: { height: 180, borderRadius: 12, marginTop: spacing.sm },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.surface,
  },
  errorText: { fontSize: 16, color: colors.text, textAlign: 'center' },
  block: { backgroundColor: colors.surface, padding: spacing.lg, gap: 10 },
  blockTitle: { fontSize: 13, color: colors.textMuted },
  grid: { flexDirection: 'row', gap: 4, height: 200, borderRadius: 14, overflow: 'hidden' },
  main: { flex: 2, backgroundColor: colors.photoPlaceholder },
  side: { flex: 1, gap: 4 },
  sideTile: { flex: 1, backgroundColor: colors.photoPlaceholder },
  single: {
    height: 220,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: colors.photoPlaceholder,
  },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  more: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(17,27,33,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: { color: colors.headerText, fontSize: 18, fontWeight: '700' },
  headline: { alignItems: 'center', gap: 4, paddingTop: 4 },
  closed: {
    backgroundColor: colors.banner,
    color: colors.tagWarnText,
    fontWeight: '700',
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: 'hidden',
  },
  price: { fontSize: 26, fontWeight: '700', color: colors.text },
  title: { fontSize: 16, color: colors.text, textAlign: 'center' },
  muted: { fontSize: 13, color: colors.textMuted },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionText: { fontSize: 12, fontWeight: '600', color: colors.primary },
  mineRow: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  mineNote: { fontSize: 13, color: colors.textMuted },
  editLink: { fontSize: 13, color: colors.primary, fontWeight: '700' },
  reportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
  },
  reportText: { fontSize: 15, color: colors.danger, fontWeight: '600' },
  notice: {
    backgroundColor: colors.banner,
    borderRadius: 10,
    overflow: 'hidden',
    padding: 10,
    fontSize: 13,
    color: colors.text,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  detailLabel: { fontSize: 15, color: colors.textMuted },
  detailValue: { fontSize: 15, color: colors.text, flexShrink: 1, textAlign: 'right' },
  body: { fontSize: 15, color: colors.text, lineHeight: 21 },
  poster: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  posterName: { fontSize: 16, color: colors.text },
});
