import Ionicons from '@expo/vector-icons/Ionicons';
import { ApiError } from '@yes-broker/api-client';
import { USER_ROLE_LABELS, type MyListing } from '@yes-broker/schemas';
import { Link, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useSession } from '@/auth/auth-context';
import { Avatar } from '@/components/avatar';
import { PrimaryButton } from '@/components/form';
import { MyListingRow } from '@/components/my-listing-row';
import { displayName } from '@/lib/format';
import { profileCompleteness } from '@/lib/profile';
import { canShare, shareListing } from '@/lib/share';
import { colors, spacing } from '@/theme';

type Tab = 'live' | 'closed';

/** Profile C — My business dashboard */
export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { api, signOut } = useAuth();
  const { user } = useSession();
  const [listings, setListings] = useState<MyListing[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('live');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setListings(await api.myListings());
      setError(null);
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "Couldn't load your listings. Check your connection.",
      );
    }
  }, [api]);

  // Har baar tab khule → taaza views / leads
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const setStatus = useCallback(
    async (l: MyListing, status: 'active' | 'sold' | 'rented') => {
      setBusyId(l.id);
      try {
        const updated = await api.updateListingStatus(l.id, status);
        setListings(
          (all) => all?.map((x) => (x.id === l.id ? { ...x, status: updated.status } : x)) ?? null,
        );
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "Couldn't update the listing");
      } finally {
        setBusyId(null);
      }
    },
    [api],
  );

  const live = listings?.filter((l) => l.status === 'active') ?? [];
  const closed = listings?.filter((l) => l.status !== 'active') ?? [];
  const shown = tab === 'live' ? live : closed;
  const completeness = profileCompleteness(user, listings?.length ?? 0);
  const subtitle = [user.companyName, user.role && USER_ROLE_LABELS[user.role]]
    .filter(Boolean)
    .join(' · ');

  const header = (
    <View style={{ gap: spacing.md }}>
      <View style={styles.card}>
        <View style={styles.me}>
          <Avatar user={user} size={52} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{displayName(user)}</Text>
            <Text style={styles.muted}>
              {subtitle || displayName({ name: null, phone: user.phone })}
            </Text>
            {subtitle ? (
              <Text style={styles.muted}>{displayName({ name: null, phone: user.phone })}</Text>
            ) : null}
          </View>
          <Pressable
            onPress={() => router.push('/edit-profile')}
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
            hitSlop={8}
          >
            <Text style={styles.link}>Edit</Text>
          </Pressable>
        </View>
        {completeness.next && (
          <Pressable
            onPress={() =>
              completeness.next === 'Post your first property'
                ? router.push('/post')
                : router.push('/edit-profile')
            }
            style={{ gap: 6 }}
            accessibilityRole="button"
          >
            <View style={styles.progressText}>
              <Text style={styles.small}>{`Profile ${completeness.percent}% complete`}</Text>
              <Text style={[styles.small, styles.link]}>{completeness.next}</Text>
            </View>
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${completeness.percent}%` }]} />
            </View>
          </Pressable>
        )}
      </View>

      <View style={styles.beta}>
        <Text style={styles.betaTitle}>Free during beta</Text>
        <Text style={styles.betaText}>Post unlimited listings while Yes Broker is in beta.</Text>
      </View>

      <View style={styles.segment} accessibilityRole="tablist">
        {(['live', 'closed'] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            style={[styles.segmentItem, tab === t && styles.segmentActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t }}
          >
            <Text style={[styles.segmentText, tab === t && styles.segmentTextActive]}>
              {t === 'live' ? `Live · ${live.length}` : `Sold / Rented · ${closed.length}`}
            </Text>
          </Pressable>
        ))}
      </View>
      {error && <Text style={styles.notice}>{error}</Text>}
    </View>
  );

  return (
    <View style={styles.screen}>
      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
        <Text style={styles.headerTitle} accessibilityRole="header">
          My business
        </Text>
      </View>
      <FlatList
        data={shown}
        keyExtractor={(l) => l.id}
        renderItem={({ item }) => (
          <MyListingRow
            listing={item}
            busy={busyId === item.id}
            onOpen={(l) => router.push(`/listing/${l.id}`)}
            onSetStatus={(l, s) => void setStatus(l, s)}
            onShare={canShare() ? (l) => void shareListing(l) : undefined}
            onEdit={(l) => router.push(`/post?edit=${l.id}`)}
          />
        )}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        ListHeaderComponent={header}
        ListHeaderComponentStyle={{ marginBottom: spacing.md }}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
            tintColor={colors.primary}
          />
        }
        ListEmptyComponent={
          listings === null ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>
                {tab === 'live'
                  ? "You don't have any live listings yet."
                  : 'No sold or rented listings yet.'}
              </Text>
              {tab === 'live' && (
                <PrimaryButton title="Post a property" onPress={() => router.push('/post')} />
              )}
            </View>
          )
        }
        ListFooterComponent={
          <View>
            <View style={styles.legal}>
              <Link href="/legal/privacy" style={styles.legalLink} accessibilityRole="link">
                Privacy Policy
              </Link>
              <Text style={styles.legalDot}>·</Text>
              <Link href="/legal/terms" style={styles.legalLink} accessibilityRole="link">
                Terms of Service
              </Link>
              <Text style={styles.legalDot}>·</Text>
              <Link href="/delete-account" style={styles.deleteLink} accessibilityRole="link">
                Delete account
              </Link>
            </View>
            <Pressable
              onPress={() => void signOut()}
              style={styles.logout}
              accessibilityRole="button"
              accessibilityLabel="Log out"
            >
              <Ionicons name="log-out-outline" size={20} color={colors.danger} />
              <Text style={styles.logoutText}>Log out</Text>
            </Pressable>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.screen },
  top: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: { fontSize: 22, fontWeight: '700', color: colors.text },
  list: { padding: spacing.lg, paddingBottom: spacing.xl },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  me: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 17, fontWeight: '600', color: colors.text },
  muted: { fontSize: 13, color: colors.textMuted },
  small: { fontSize: 13, color: colors.text },
  link: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  progressText: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.border },
  barFill: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
  beta: { backgroundColor: colors.primary, borderRadius: 16, padding: 14, gap: 4 },
  betaTitle: { color: colors.headerText, fontSize: 15, fontWeight: '700' },
  betaText: { color: colors.headerText, fontSize: 13, opacity: 0.9 },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.inputBackground,
    borderRadius: 12,
    padding: 4,
  },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 9 },
  segmentActive: {
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  segmentText: { fontSize: 13, color: colors.textMuted },
  segmentTextActive: { color: colors.primary, fontWeight: '700' },
  notice: {
    backgroundColor: colors.banner,
    borderRadius: 10,
    overflow: 'hidden',
    padding: 10,
    fontSize: 13,
    color: colors.text,
  },
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: 32 },
  emptyText: { fontSize: 15, color: colors.textMuted, textAlign: 'center' },
  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  logoutText: { color: colors.danger, fontSize: 16, fontWeight: '600' },
  legal: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  legalLink: { color: colors.primary, fontSize: 14, fontWeight: '600' },
  legalDot: { color: colors.textMuted, fontSize: 14 },
  deleteLink: { color: colors.danger, fontSize: 14, fontWeight: '600' },
});
