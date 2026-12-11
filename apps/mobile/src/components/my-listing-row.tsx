import Ionicons from '@expo/vector-icons/Ionicons';
import {
  closedStatusesFor,
  formatPrice,
  LISTING_STATUS_LABELS,
  type MyListing,
} from '@yes-broker/schemas';
import { Image } from 'expo-image';
import { memo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { resolveMediaUrl } from '@/lib/media';
import { colors, spacing } from '@/theme';

interface Props {
  listing: MyListing;
  busy: boolean;
  onOpen: (l: MyListing) => void;
  onSetStatus: (l: MyListing, status: 'active' | 'sold' | 'rented') => void;
  onShare?: (l: MyListing) => void;
  onEdit: (l: MyListing) => void;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Profile C: meri listing — status, views / leads, aur Mark sold / Make live */
function MyListingRowBase({ listing: l, busy, onOpen, onSetStatus, onShare, onEdit }: Props) {
  const live = l.status === 'active';
  // Sale + Rent wali listing: 'Mark sold' aur 'Mark rented' dono
  const closeTo = closedStatusesFor(l.offers.map((o) => o.listingType));

  return (
    // Upar ka hissa (photo + details) khulta hai; neeche ke action buttons alag (nested button nahi)
    <View style={styles.card}>
      <Pressable
        onPress={() => onOpen(l)}
        style={styles.main}
        accessibilityRole="button"
        accessibilityLabel={`${l.title}, ${LISTING_STATUS_LABELS[l.status]}`}
      >
        {l.coverPhoto ? (
          <Image
            source={{ uri: resolveMediaUrl(l.coverPhoto.url) }}
            style={styles.photo}
            contentFit="cover"
          />
        ) : (
          <View style={[styles.photo, styles.placeholder]}>
            <Ionicons name="home-outline" size={22} color={colors.photoPlaceholderText} />
          </View>
        )}
        <View style={styles.body}>
          <View style={styles.top}>
            <Text style={styles.price}>{formatPrice(l.price, l.listingType)}</Text>
            <Text style={[styles.status, { color: live ? colors.accent : colors.textMuted }]}>
              {`● ${LISTING_STATUS_LABELS[l.status]}`}
            </Text>
          </View>
          <Text style={styles.title} numberOfLines={1}>
            {l.title}
          </Text>
          <View style={styles.stats}>
            <Text style={styles.stat}>{plural(l.viewsCount, 'view')}</Text>
            <Text style={[styles.stat, { color: colors.primary, fontWeight: '600' }]}>
              {plural(l.leadsCount, 'lead')}
            </Text>
          </View>
        </View>
      </Pressable>
      <View style={styles.actions}>
        {busy ? (
          <ActivityIndicator color={colors.primary} />
        ) : live ? (
          <>
            <Pressable
              onPress={() => onEdit(l)}
              accessibilityRole="button"
              accessibilityLabel={`Edit: ${l.title}`}
              hitSlop={6}
            >
              <Text style={styles.action}>Edit</Text>
            </Pressable>
            {onShare && (
              <Pressable
                onPress={() => onShare(l)}
                accessibilityRole="button"
                accessibilityLabel={`Share: ${l.title}`}
                hitSlop={6}
              >
                <Text style={styles.action}>Share</Text>
              </Pressable>
            )}
            {closeTo.map((status) => {
              const label = status === 'rented' ? 'Mark rented' : 'Mark sold';
              return (
                <Pressable
                  key={status}
                  onPress={() => onSetStatus(l, status)}
                  accessibilityRole="button"
                  accessibilityLabel={`${label}: ${l.title}`}
                  hitSlop={6}
                >
                  <Text style={[styles.action, { color: colors.textMuted }]}>{label}</Text>
                </Pressable>
              );
            })}
          </>
        ) : (
          <Pressable
            onPress={() => onSetStatus(l, 'active')}
            accessibilityRole="button"
            accessibilityLabel={`Make live again: ${l.title}`}
            hitSlop={6}
          >
            <Text style={styles.action}>Make live again</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export const MyListingRow = memo(MyListingRowBase);

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  main: { flexDirection: 'row', gap: spacing.md },
  photo: { width: 72, height: 72, borderRadius: 10 },
  placeholder: {
    backgroundColor: colors.photoPlaceholder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, minWidth: 0, gap: 4 },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  price: { fontSize: 15, fontWeight: '700', color: colors.text },
  status: { fontSize: 12, fontWeight: '600' },
  title: { fontSize: 13, color: colors.text },
  stats: { flexDirection: 'row', gap: 12 },
  stat: { fontSize: 12, color: colors.textMuted },
  /** Photo ke neeche se nahi, details ke neeche se shuru (72 photo + 12 gap) */
  actions: { flexDirection: 'row', gap: 16, minHeight: 20, marginLeft: 72 + spacing.md },
  action: { fontSize: 13, fontWeight: '600', color: colors.primary },
});
