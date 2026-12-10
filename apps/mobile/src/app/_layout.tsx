import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { AuthProvider, useAuth } from '@/auth/auth-context';
import { ChatProvider, useChatReady } from '@/chat/chat-context';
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
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <ChatProvider>
        <StatusBar style="light" />
        <RootStack />
      </ChatProvider>
    </AuthProvider>
  );
}
