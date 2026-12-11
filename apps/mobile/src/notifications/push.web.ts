// Web pe Expo push nahi chalta (sirf Android / iOS) — browser tab mein chat real-time hi hai

export const MESSAGES_CHANNEL = 'messages';

export type PushSetup =
  | { status: 'registered'; token: string; platform: 'ios' | 'android' }
  | { status: 'denied' }
  | { status: 'unsupported'; reason: string };

export const pushUnsupportedReason = () => 'Push notifications are not available on the web';

export async function getPushSetup(): Promise<PushSetup> {
  return { status: 'unsupported', reason: pushUnsupportedReason() };
}

export const conversationIdFrom = () => null;
