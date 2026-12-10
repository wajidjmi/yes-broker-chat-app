import { Slot, usePathname, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useChatState } from '@/chat/chat-context';
import { BottomNav, type NavTab } from '@/components/bottom-nav';
import { colors } from '@/theme';

const TAB_PATHS = {
  home: '/',
  search: '/search',
  chats: '/chats',
  profile: '/profile',
} as const satisfies Record<NavTab, string>;

const tabFor = (pathname: string): NavTab =>
  (Object.entries(TAB_PATHS).find(([, p]) => p !== '/' && pathname.startsWith(p))?.[0] as NavTab) ??
  'home';

/** Saare tabs ke neeche ek hi bottom nav; beech ka + = property post */
export default function TabsLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const { conversations } = useChatState();
  const unread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
  const active = tabFor(pathname);

  return (
    <View style={{ flex: 1, backgroundColor: colors.screen }}>
      <View style={{ flex: 1 }}>
        <Slot />
      </View>
      <BottomNav
        active={active}
        unreadChats={unread}
        onTab={(tab) => tab !== active && router.replace(TAB_PATHS[tab])}
        onPost={() => router.push('/post')}
      />
    </View>
  );
}
