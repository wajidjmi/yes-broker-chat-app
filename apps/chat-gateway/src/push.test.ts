import { describe, expect, it, vi } from 'vitest';
import { ExpoPushSender, type PushMessage } from './push';

const msg = (to: string): PushMessage => ({ to, title: 'Ramesh', body: 'Hi', data: {} });
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('ExpoPushSender', () => {
  it('100-100 ke batch, Android channel + sound; DeviceNotRegistered wale tokens wapas', async () => {
    const fetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const batch = JSON.parse(String(init!.body)) as PushMessage[];
      return json(200, {
        data: batch.map((m) =>
          m.to === 'gone'
            ? { status: 'error', details: { error: 'DeviceNotRegistered' } }
            : { status: 'ok', id: 'r1' },
        ),
      });
    });
    const sender = new ExpoPushSender({ fetch: fetch as typeof globalThis.fetch });
    const messages = [...Array.from({ length: 150 }, (_, i) => msg(`t${i}`)), msg('gone')];

    const { invalidTokens } = await sender.send(messages);

    expect(fetch).toHaveBeenCalledTimes(2);
    const first = JSON.parse(String(fetch.mock.calls[0]![1]!.body));
    expect(first).toHaveLength(100);
    expect(first[0]).toMatchObject({ channelId: 'messages', sound: 'default', priority: 'high' });
    expect(invalidTokens).toEqual(['gone']);
  });

  it('Expo down / network error pe crash nahi, kuch invalid nahi', async () => {
    const logger = { error: vi.fn() };
    const down = new ExpoPushSender({
      fetch: (async () => json(503, { errors: [] })) as typeof fetch,
      logger,
    });
    expect(await down.send([msg('a')])).toEqual({ invalidTokens: [] });
    const offline = new ExpoPushSender({
      fetch: (async () => {
        throw new Error('ENOTFOUND');
      }) as typeof fetch,
      logger,
    });
    expect(await offline.send([msg('a')])).toEqual({ invalidTokens: [] });
    expect(logger.error).toHaveBeenCalledTimes(2);
  });

  it('access token ho to Authorization header', async () => {
    const fetch = vi.fn(async () => json(200, { data: [{ status: 'ok', id: 'x' }] }));
    await new ExpoPushSender({ fetch: fetch as typeof globalThis.fetch, accessToken: 'abc' }).send([
      msg('a'),
    ]);
    expect((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].headers).toMatchObject({
      authorization: 'Bearer abc',
    });
  });
});
