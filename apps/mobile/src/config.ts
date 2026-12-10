import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Local development: API usi computer pe chal rahi hai jahan Expo dev server chal raha hai.
 * Phone (Expo Go) ko Mac ka Wi-Fi IP chahiye — woh Expo ke hostUri ("192.168.1.5:8081") se mil jaata hai.
 * Server deploy hone ke baad .env mein EXPO_PUBLIC_API_URL / EXPO_PUBLIC_CHAT_URL set karo.
 */
function devHost(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.hostname;
  return Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
}

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? `http://${devHost()}:4000`;
export const CHAT_URL = process.env.EXPO_PUBLIC_CHAT_URL ?? `http://${devHost()}:4001`;

/** Local dev mein OTP SMS nahi jaata — yahi code chalta hai (API ka DevOtpProvider) */
export const DEV_OTP_HINT = __DEV__ ? '123456' : null;
