import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/theme';

export type NavTab = 'home' | 'search' | 'chats' | 'profile';

interface Props {
  active: NavTab;
  unreadChats: number;
  onTab: (tab: NavTab) => void;
  onPost: () => void;
}

function Tab({
  label,
  icon,
  active,
  badge,
  onPress,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  active: boolean;
  badge?: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={styles.tab}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
    >
      <View>
        <Ionicons name={icon} size={23} color={active ? colors.primary : colors.textMuted} />
        {!!badge && (
          <Text style={styles.badge} accessibilityLabel={`${badge} unread`}>
            {badge > 99 ? '99+' : badge}
          </Text>
        )}
      </View>
      <Text style={[styles.label, active && styles.labelActive]}>{label}</Text>
    </Pressable>
  );
}

/** Design B ka bottom nav: Home · Search · + · Chats · Profile */
export function BottomNav({ active, unreadChats, onTab, onPost }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}
      accessibilityRole="tablist"
    >
      <Tab
        label="Home"
        icon={active === 'home' ? 'home' : 'home-outline'}
        active={active === 'home'}
        onPress={() => onTab('home')}
      />
      <Tab
        label="Search"
        icon={active === 'search' ? 'search' : 'search-outline'}
        active={active === 'search'}
        onPress={() => onTab('search')}
      />
      <Pressable
        onPress={onPost}
        style={styles.post}
        accessibilityRole="button"
        accessibilityLabel="Post property"
      >
        <Ionicons name="add" size={28} color={colors.headerText} />
      </Pressable>
      <Tab
        label="Chats"
        icon={active === 'chats' ? 'chatbubbles' : 'chatbubbles-outline'}
        active={active === 'chats'}
        badge={unreadChats}
        onPress={() => onTab('chats')}
      />
      <Tab
        label="Profile"
        icon={active === 'profile' ? 'person' : 'person-outline'}
        active={active === 'profile'}
        onPress={() => onTab('profile')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 8,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  tab: { alignItems: 'center', gap: 3, minWidth: 56 },
  label: { fontSize: 11, color: colors.textMuted },
  labelActive: { color: colors.primary, fontWeight: '600' },
  post: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOpacity: 0.35,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    backgroundColor: colors.accent,
    color: colors.headerText,
    borderRadius: 9,
    overflow: 'hidden',
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
});
