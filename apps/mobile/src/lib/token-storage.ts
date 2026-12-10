import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'yesbroker.session';

/**
 * Phone pe: SecureStore (encrypted Keychain/Keystore).
 * Web pe: sessionStorage — har browser tab alag user ban sakta hai, local testing mein do tab = do users.
 */
export const tokenStorage = {
  async get(): Promise<string | null> {
    if (Platform.OS === 'web') return globalThis.sessionStorage?.getItem(KEY) ?? null;
    return SecureStore.getItemAsync(KEY);
  },
  async set(value: string): Promise<void> {
    if (Platform.OS === 'web') return globalThis.sessionStorage?.setItem(KEY, value);
    await SecureStore.setItemAsync(KEY, value);
  },
  async clear(): Promise<void> {
    if (Platform.OS === 'web') return globalThis.sessionStorage?.removeItem(KEY);
    await SecureStore.deleteItemAsync(KEY);
  },
};
