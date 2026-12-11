import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { colors } from '@/theme';

// Push notifications (Expo → FCM / APNs). Server sirf offline user ko bhejta hai (apps/chat-gateway/src/push.ts).

/** Server wala hi naam — Android pe channel na mile to notification nahi dikhti */
export const MESSAGES_CHANNEL = 'messages';

export type PushSetup =
  | { status: 'registered'; token: string; platform: 'ios' | 'android' }
  | { status: 'denied' }
  | { status: 'unsupported'; reason: string };

// App khuli ho tab bhi notification dikhe (jaise web pe chat khuli ho aur phone pe app)
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const projectId = (): string | undefined =>
  Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

/** Push kyun nahi chal sakta — null = chal sakta hai */
export function pushUnsupportedReason(): string | null {
  if (!Device.isDevice) return 'Push needs a real phone (not a simulator)';
  if (
    Platform.OS === 'android' &&
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient
  )
    return 'Expo Go on Android has no push — use a development build';
  if (!projectId()) return 'No EAS project ID yet (run "eas init")';
  return null;
}

/** Permission maango + Expo push token lo. Kabhi throw nahi karta. */
export async function getPushSetup(): Promise<PushSetup> {
  const reason = pushUnsupportedReason();
  if (reason) return { status: 'unsupported', reason };
  try {
    // Android 13+: channel pehle, warna permission ka popup hi nahi aata
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(MESSAGES_CHANNEL, {
        name: 'Messages',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: colors.primary,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return { status: 'denied' };
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId: projectId() });
    return {
      status: 'registered',
      token: data,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
    };
  } catch (err) {
    // Expo server tak net nahi, ya config — chat bina push ke chalti rahe
    return { status: 'unsupported', reason: err instanceof Error ? err.message : String(err) };
  }
}

/** Notification pe tap → kaunsi chat kholni hai */
export function conversationIdFrom(
  response: Notifications.NotificationResponse | null | undefined,
): string | null {
  const id = response?.notification.request.content.data?.conversationId;
  return typeof id === 'string' ? id : null;
}
