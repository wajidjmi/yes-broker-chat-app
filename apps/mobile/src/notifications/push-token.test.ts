import { registerPush, unregisterPush } from './push-token';

const api = () => ({
  savePushToken: jest.fn(async () => undefined),
  deletePushToken: jest.fn(async () => undefined),
});

describe('push token', () => {
  it('permission mili → server ko token; logout pe wahi token ek baar hatta hai', async () => {
    const a = api();
    const result = await registerPush(a, async () => ({
      status: 'registered',
      token: 'ExponentPushToken[abc]',
      platform: 'android',
    }));
    expect(result.status).toBe('registered');
    expect(a.savePushToken).toHaveBeenCalledWith({
      token: 'ExponentPushToken[abc]',
      platform: 'android',
    });

    await unregisterPush(a);
    await unregisterPush(a);
    expect(a.deletePushToken).toHaveBeenCalledTimes(1);
    expect(a.deletePushToken).toHaveBeenCalledWith('ExponentPushToken[abc]');
  });

  it('permission nahi / Expo Go / web → server ko kuch nahi, logout pe bhi kuch nahi', async () => {
    const a = api();
    await registerPush(a, async () => ({ status: 'denied' }));
    await registerPush(a, async () => ({ status: 'unsupported', reason: 'web' }));
    await unregisterPush(a);
    expect(a.savePushToken).not.toHaveBeenCalled();
    expect(a.deletePushToken).not.toHaveBeenCalled();
  });

  it('server tak nahi pahuncha → crash nahi, chat bina push ke', async () => {
    const a = api();
    a.savePushToken.mockRejectedValueOnce(new Error('offline'));
    const result = await registerPush(a, async () => ({
      status: 'registered',
      token: 'ExponentPushToken[x]',
      platform: 'ios',
    }));
    expect(result.status).toBe('unsupported');
  });
});
