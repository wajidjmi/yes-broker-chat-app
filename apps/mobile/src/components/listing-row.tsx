import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AREA_UNIT_LABELS,
  bhkLabel,
  formatIndianNumber,
  formatPrice,
  otherOffersLabel,
  postedAgo,
  PROPERTY_TYPE_LABELS,
  USER_ROLE_LABELS,
  type ListingCard,
} from '@yes-broker/schemas';
import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { resolveMediaUrl } from '@/lib/media';
import { colors, spacing } from '@/theme';

/** Search A ki list row: photo left, price + title + area/floor + tags */
function ListingRowBase({
  listing: l,
  onPress,
}: {
  listing: ListingCard;
  onPress: (l: ListingCard) => void;
}) {
  const meta = [
    `${formatIndianNumber(l.areaValue)} ${AREA_UNIT_LABELS[l.areaUnit]}`,
    l.floor !== null ? `Floor ${l.floor}${l.totalFloors ? `/${l.totalFloors}` : ''}` : null,
    l.locality,
  ]
    .filter(Boolean)
    .join(' · ');
  const title = `${l.bhk !== null ? `${bhkLabel(l.bhk)} ` : ''}${PROPERTY_TYPE_LABELS[l.propertyType]}`;

  return (
    <Pressable
      onPress={() => onPress(l)}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.inputBackground }]}
      accessibilityRole="button"
      accessibilityLabel={`${l.title}, ${formatPrice(l.price, l.listingType)}`}
    >
      {l.coverPhoto ? (
        <Image
          source={{ uri: resolveMediaUrl(l.coverPhoto.url) }}
          style={styles.photo}
          contentFit="cover"
        />
      ) : (
        <View style={[styles.photo, styles.placeholder]}>
          <Ionicons name="home-outline" size={26} color={colors.photoPlaceholderText} />
        </View>
      )}
      <View style={styles.body}>
        <Text style={styles.price}>{formatPrice(l.price, l.listingType)}</Text>
        {otherOffersLabel(l) && (
          <Text style={styles.also} numberOfLines={1}>
            {otherOffersLabel(l)}
          </Text>
        )}
        <Text style={styles.title} numberOfLines={1}>
          {l.title || title}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {meta}
        </Text>
        <Text style={styles.meta}>{postedAgo(l.createdAt)}</Text>
        <View style={styles.tags}>
          {l.isNegotiable && <Text style={[styles.tag, styles.warn]}>Negotiable</Text>}
          {l.postedBy.role && <Text style={styles.tag}>{USER_ROLE_LABELS[l.postedBy.role]}</Text>}
          {l.distanceKm !== null && <Text style={styles.tag}>{`${l.distanceKm} km`}</Text>}
        </View>
      </View>
    </Pressable>
  );
}

export const ListingRow = memo(ListingRowBase);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  photo: { width: 112, height: 96, borderRadius: 12 },
  placeholder: {
    backgroundColor: colors.photoPlaceholder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, minWidth: 0, gap: 4 },
  price: { fontSize: 17, fontWeight: '700', color: colors.text },
  title: { fontSize: 14, fontWeight: '600', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  also: { fontSize: 12, color: colors.primary, fontWeight: '600' },
  tag: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.text,
    backgroundColor: colors.inputBackground,
    borderRadius: 6,
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  warn: { backgroundColor: colors.banner, color: colors.tagWarnText },
});
