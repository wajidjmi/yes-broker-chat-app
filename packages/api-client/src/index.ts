import type {
  AuthResponse,
  ChatMessage,
  ConversationSummary,
  createListingSchema,
  ListingDetail,
  ListingsPage,
  ListListingsQuery,
  ListMessagesQuery,
  PublicUser,
  startConversationSchema,
  updateProfileSchema,
} from '@yes-broker/schemas';
import type { z } from 'zod';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(ApiError.messageFrom(status, body));
  }

  /** Server ka message (Hinglish) user ko dikhane layak */
  private static messageFrom(status: number, body: unknown): string {
    if (body && typeof body === 'object') {
      const b = body as { issues?: { message: string }[]; message?: unknown };
      if (b.issues?.[0]?.message) return b.issues[0].message;
      if (typeof b.message === 'string') return b.message;
    }
    return `Request failed (${status})`;
  }
}

export interface ApiClientOptions {
  baseUrl: string;
  getToken: () => string | null | undefined;
  fetch?: typeof fetch;
}

type Query = Record<string, string | number | undefined>;

export function createApiClient({ baseUrl, getToken, fetch: fetchFn = fetch }: ApiClientOptions) {
  async function request<T>(
    method: string,
    path: string,
    body?: unknown,
    query?: Query,
  ): Promise<T> {
    const url = new URL(path, baseUrl);
    for (const [k, v] of Object.entries(query ?? {}))
      if (v !== undefined) url.searchParams.set(k, String(v));

    const token = getToken();
    // FormData (photo upload) pe Content-Type mat lagao — boundary ke saath fetch khud lagata hai
    const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
    const res = await fetchFn(url.toString(), {
      method,
      headers: {
        ...(body !== undefined && !isForm && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
    const data = res.status === 204 ? undefined : await res.json().catch(() => undefined);
    if (!res.ok) throw new ApiError(res.status, data);
    return data as T;
  }

  return {
    requestOtp: (phone: string) =>
      request<{ sent: true }>('POST', '/v1/auth/otp/request', { phone }),
    verifyOtp: (phone: string, otp: string) =>
      request<AuthResponse>('POST', '/v1/auth/otp/verify', { phone, otp }),

    me: () => request<PublicUser>('GET', '/v1/me'),
    updateMe: (input: z.input<typeof updateProfileSchema>) =>
      request<PublicUser>('PATCH', '/v1/me', input),

    listConversations: () => request<ConversationSummary[]>('GET', '/v1/conversations'),
    startConversation: (input: z.input<typeof startConversationSchema>) =>
      request<ConversationSummary>('POST', '/v1/conversations', input),
    listListings: (query: Partial<ListListingsQuery> = {}) =>
      request<ListingsPage>('GET', '/v1/listings', undefined, query),
    getListing: (id: string) => request<ListingDetail>('GET', `/v1/listings/${id}`),
    createListing: (input: z.input<typeof createListingSchema>) =>
      request<ListingDetail>('POST', '/v1/listings', input),
    /** FormData mein "file" field (photo). Returns `{ url: "/uploads/…" }` */
    uploadMedia: (form: FormData) => request<{ url: string }>('POST', '/v1/media', form),

    listMessages: (conversationId: string, query: Partial<ListMessagesQuery> = {}) =>
      request<ChatMessage[]>(
        'GET',
        `/v1/conversations/${conversationId}/messages`,
        undefined,
        query,
      ),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
