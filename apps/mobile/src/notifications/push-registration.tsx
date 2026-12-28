import { useAuth } from '@/auth/auth-context';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { conversationIdFrom, getPushSetup } from './push';
import { registerPush } from './push-token';

/** Login ke baad: token server ko; notification pe tap → wahi chat (app band thi tab bhi) */
export function PushRegistration() {
  const { api } = useAuth();
  const router = useRouter();
  const lastResponse = Notifications.useLastNotificationResponse();

  useEffect(() => {
    void registerPush(api, getPushSetup);
    // Token badle (reinstall / OS ne naya diya) to dobara bhejo
    const sub = Notifications.addPushTokenListener(() => void registerPush(api, getPushSetup));
    return () => sub.remove();
  }, [api]);

  useEffect(() => {
    if (lastResponse?.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = conversationIdFrom(lastResponse);
    if (!id) return;
    router.push(`/chat/${id}`);
    // Ek hi baar — wapas aane pe dobara na khule
    void Notifications.clearLastNotificationResponseAsync();
  }, [lastResponse, router]);

  return null;
}
