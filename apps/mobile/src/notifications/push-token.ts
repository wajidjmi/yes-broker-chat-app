import type { ApiClient } from '@yes-broker/api-client';
import type { PushSetup } from './push';

// Is phone ka token server pe kaunsa hai — logout pe wahi hatana hai (warna logout ke baad bhi notification)
let registered: string | null = null;

/** Permission + token lo, server ko bhejo. Fail ho to chat bina push ke chalti hai. */
export async function registerPush(
  api: Pick<ApiClient, 'savePushToken'>,
  setup: () => Promise<PushSetup>,
): Promise<PushSetup> {
  const result = await setup();
  if (result.status !== 'registered') return result;
  try {
    await api.savePushToken({ token: result.token, platform: result.platform });
    registered = result.token;
    return result;
  } catch {
    return { status: 'unsupported', reason: 'Could not reach the server' };
  }
}

/** Logout se pehle — is phone pe ab is user ki notification nahi */
export async function unregisterPush(api: Pick<ApiClient, 'deletePushToken'>): Promise<void> {
  const token = registered;
  registered = null;
  if (token) await api.deletePushToken(token).catch(() => undefined);
}
