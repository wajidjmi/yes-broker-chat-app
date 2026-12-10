import { describe, expect, it, vi } from 'vitest';
import { ApiError, createApiClient } from './index';

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('createApiClient', () => {
  it('token header aur query params bhejta hai', async () => {
    const fetch = vi.fn(async () => jsonResponse(200, []));
    const api = createApiClient({ baseUrl: 'http://api.test', getToken: () => 'tok', fetch });

    await api.listMessages('c1', { afterSeq: 5, beforeSeq: undefined });

    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api.test/v1/conversations/c1/messages?afterSeq=5');
    expect(init.headers).toEqual({ Authorization: 'Bearer tok' });
  });

  it('token na ho to Authorization header nahi', async () => {
    const fetch = vi.fn(async () => jsonResponse(200, { sent: true }));
    const api = createApiClient({ baseUrl: 'http://api.test', getToken: () => null, fetch });
    await api.requestOtp('9876543210');
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(init.body).toBe('{"phone":"9876543210"}');
  });

  it('validation error ka pehla message ApiError mein aata hai', async () => {
    const fetch = vi.fn(async () =>
      jsonResponse(400, { issues: [{ path: 'phone', message: 'Valid number daalo' }] }),
    );
    const api = createApiClient({ baseUrl: 'http://api.test', getToken: () => null, fetch });
    const err = await api.requestOtp('1').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 400, message: 'Valid number daalo' });
  });

  it('photo upload: FormData seedha jaata hai, Content-Type fetch khud lagata hai', async () => {
    const fetch = vi.fn(async () => jsonResponse(201, { url: '/uploads/a.png' }));
    const api = createApiClient({ baseUrl: 'http://api.test', getToken: () => 'tok', fetch });
    const form = new FormData();
    form.append('file', new Blob(['x']), 'a.png');

    await expect(api.uploadMedia(form)).resolves.toEqual({ url: '/uploads/a.png' });
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.body).toBe(form);
    expect(init.headers).toEqual({ Authorization: 'Bearer tok' });
  });

  it('listListings undefined filters URL mein nahi bhejta', async () => {
    const fetch = vi.fn(async () => jsonResponse(200, { items: [], nextCursor: null }));
    const api = createApiClient({ baseUrl: 'http://api.test', getToken: () => 'tok', fetch });
    await api.listListings({ category: 'buy', city: undefined, cursor: 'abc' });
    const [url] = fetch.mock.calls[0] as unknown as [string];
    expect(url).toBe('http://api.test/v1/listings?category=buy&cursor=abc');
  });

  it('filters ki list comma se, khaali list aur undefined skip', async () => {
    const fetch = vi.fn(async () => jsonResponse(200, { items: [], nextCursor: null, total: 0 }));
    const api = createApiClient({ baseUrl: 'http://api.test', getToken: () => 'tok', fetch });
    await api.listListings({ bhk: [2, 3], listingTypes: [], readyToMove: true, sort: 'price_asc' });
    const [url] = fetch.mock.calls[0] as unknown as [string];
    expect(url).toBe('http://api.test/v1/listings?bhk=2%2C3&readyToMove=true&sort=price_asc');
  });
});
