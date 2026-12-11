import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AuthProvider, useAuth } from '@/auth/auth-context';
import { ChatProvider, useChatReady } from '@/chat/chat-context';
import { PushRegistration } from '@/notifications/push-registration';
import { colors } from '@/theme';

function RootStack() {
  const { state } = useAuth();
  const chatReady = useChatReady();
  const signedIn = state.status === 'signedIn';

  if (state.status === 'loading' || (signedIn && !chatReady)) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.surface,
        }}
      >
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <>
      {signedIn && <PushRegistration />}
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: colors.headerText,
          headerTitleStyle: { fontWeight: '600' },
          // SDK 58: iOS 26 pe header default transparent hota hai — WhatsApp jaisa solid header chahiye
          headerTransparent: false,
          contentStyle: { backgroundColor: colors.surface },
        }}
      >
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="post" options={{ headerShown: false }} />
          <Stack.Screen name="new-chat" options={{ title: 'New chat' }} />
          <Stack.Screen name="chat/[id]" options={{ title: '' }} />
          <Stack.Screen name="listing/[id]" options={{ title: 'Property info' }} />
          <Stack.Screen name="edit-profile" options={{ title: 'Edit profile' }} />
          <Stack.Screen name="report" options={{ title: 'Report' }} />
          <Stack.Screen name="delete-account" options={{ title: 'Delete account' }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" options={{ headerShown: false }} />
        </Stack.Protected>
        {/* Login se pehle aur baad dono */}
        <Stack.Screen name="legal/[doc]" options={{ title: '' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <ChatProvider>
        <StatusBar style="light" />
        {/* Badi screen (web / tablet) pe app beech mein ek column — phone pe poori width */}
        <View style={styles.page}>
          <View style={styles.column} testID="app-column">
            <RootStack />
          </View>
        </View>
      </ChatProvider>
    </AuthProvider>
  );
}

/** Isse zyada chaudi screen pe cards / rows phail ke ajeeb lagte hain */
export const MAX_CONTENT_WIDTH = 720;

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.screen },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
});
