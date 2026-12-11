import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AREA_UNIT_LABELS,
  bhkLabel,
  formatIndianNumber,
  formatPrice,
  isRentalListing,
  offerTypesLabel,
  otherOffersLabel,
  postedAgo,
  USER_ROLE_LABELS,
  type ListingCard as Listing,
} from '@yes-broker/schemas';
import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { resolveMediaUrl } from '@/lib/media';
import { colors, spacing } from '@/theme';

interface Props {
  listing: Listing;
  /** Apni listing pe "Chat" nahi dikhta */
  isMine: boolean;
  onChat?: (listing: Listing) => void;
  onPress?: (listing: Listing) => void;
}

function Stat({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.stat}>
      <Ionicons name={icon} size={15} color={colors.textMuted} />
      <Text style={styles.statText}>{text}</Text>
    </View>
  );
}

/** Home B ka photo card: photo + tag, price, title, BHK/area/floor, kisne post kiya + Chat */
function ListingCardBase({ listing: l, isMine, onChat, onPress }: Props) {
  const rental = isRentalListing(l.listingType);
  const poster = [
    l.postedBy.name ?? 'User',
    l.postedBy.role && USER_ROLE_LABELS[l.postedBy.role],
    postedAgo(l.createdAt),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    // Card ka clickable hissa aur "Chat" button alag — button ke andar button galat HTML hai (web)
    <View style={styles.card} testID={`listing-${l.id}`}>
      <Pressable
        onPress={() => onPress?.(l)}
        accessibilityRole="button"
        accessibilityLabel={`${l.title}, ${formatPrice(l.price, l.listingType)}`}
      >
        <View style={styles.photoWrap}>
          {l.coverPhoto ? (
            <Image
              source={{ uri: resolveMediaUrl(l.coverPhoto.url) }}
              style={styles.photo}
              contentFit="cover"
              transition={150}
            />
          ) : (
            <View style={[styles.photo, styles.placeholder]}>
              <Ionicons name="home-outline" size={36} color={colors.photoPlaceholderText} />
            </View>
          )}
          <Text style={styles.tag}>{offerTypesLabel(l).toUpperCase()}</Text>
          {l.photoCount > 1 && <Text style={styles.count}>{`1/${l.photoCount}`}</Text>}
        </View>

        <View style={styles.body}>
          <View style={styles.priceRow}>
            <Text style={styles.price}>{formatPrice(l.price, l.listingType)}</Text>
            {!rental && (
              <Text style={styles.muted}>{`₹${formatIndianNumber(l.pricePerSqft)}/sqft`}</Text>
            )}
          </View>
          {otherOffersLabel(l) && (
            <Text style={styles.also} numberOfLines={1}>
              {otherOffersLabel(l)}
            </Text>
          )}
          <Text style={styles.title} numberOfLines={1}>
            {l.title}
          </Text>
          <View style={styles.stats}>
            {l.bhk !== null && <Stat icon="bed-outline" text={bhkLabel(l.bhk)} />}
            <Stat
              icon="resize-outline"
              text={`${formatIndianNumber(l.areaValue)} ${AREA_UNIT_LABELS[l.areaUnit]}`}
            />
            {l.floor !== null && (
              <Stat
                icon="layers-outline"
                text={l.totalFloors ? `${l.floor} / ${l.totalFloors}` : `${l.floor}`}
              />
            )}
          </View>
          <View style={styles.location}>
            <Ionicons name="location-outline" size={14} color={colors.textMuted} />
            <Text style={styles.muted} numberOfLines={1}>
              {`${l.locality}, ${l.city}${l.distanceKm !== null ? ` · ${l.distanceKm} km` : ''}`}
            </Text>
          </View>
        </View>
      </Pressable>
      <View style={styles.footer}>
        <Text style={[styles.muted, { flex: 1 }]} numberOfLines={1}>
          {poster}
        </Text>
        {!isMine && onChat && (
          <Pressable
            onPress={() => onChat(l)}
            style={({ pressed }) => [styles.chat, pressed && { backgroundColor: colors.mint }]}
            accessibilityRole="button"
            accessibilityLabel={`Chat about ${l.title}`}
            hitSlop={6}
          >
            <Ionicons name="chatbubble-outline" size={14} color={colors.primary} />
            <Text style={styles.chatText}>Chat</Text>
          </Pressable>
        )}
        {isMine && <Text style={styles.mine}>Your listing</Text>}
      </View>
    </View>
  );
}

export const ListingCard = memo(ListingCardBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#111B21',
    shadowOpacity: 0.08,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  photoWrap: { position: 'relative' },
  photo: { width: '100%', height: 180 },
  placeholder: {
    backgroundColor: colors.photoPlaceholder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  also: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  tag: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: colors.primary,
    color: colors.headerText,
    borderRadius: 6,
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 3,
    fontSize: 11,
    fontWeight: '700',
  },
  count: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(17,27,33,0.65)',
    color: colors.headerText,
    borderRadius: 6,
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 2,
    fontSize: 11,
  },
  body: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: 6, gap: 6 },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  price: { fontSize: 19, fontWeight: '700', color: colors.text },
  title: { fontSize: 15, fontWeight: '600', color: colors.text },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statText: { fontSize: 13, color: colors.textMuted },
  location: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  muted: { fontSize: 12, color: colors.textMuted },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: 14,
    marginBottom: 14,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  chat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  chatText: { color: colors.primary, fontSize: 13, fontWeight: '600' },
  mine: { fontSize: 12, color: colors.primary, fontWeight: '600' },
});
