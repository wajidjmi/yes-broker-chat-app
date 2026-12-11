import type {
  AuthResponse,
  CallResponse,
  ChatMessage,
  ConversationSummary,
  createListingSchema,
  createReportSchema,
  ListingDetail,
  ListingsPage,
  ListListingsQuery,
  ListMessagesQuery,
  MyListing,
  MyProfile,
  PushTokenInput,
  ReportResponse,
  UpdateListingStatus,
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

type QueryValue = string | number | boolean | readonly (string | number)[] | undefined;
type Query = Record<string, QueryValue>;

export function createApiClient({ baseUrl, getToken, fetch: fetchFn = fetch }: ApiClientOptions) {
  async function request<T>(
    method: string,
    path: string,
    body?: unknown,
    query?: Query,
  ): Promise<T> {
    const url = new URL(path, baseUrl);
    for (const [k, v] of Object.entries(query ?? {})) {
      if (v === undefined || (Array.isArray(v) && v.length === 0)) continue;
      // Lists comma se: bhk=2,3 (server ka csv() parse karta hai)
      url.searchParams.set(k, Array.isArray(v) ? v.join(',') : String(v));
    }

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

    me: () => request<MyProfile>('GET', '/v1/me'),
    updateMe: (input: z.input<typeof updateProfileSchema>) =>
      request<MyProfile>('PATCH', '/v1/me', input),

    listConversations: () => request<ConversationSummary[]>('GET', '/v1/conversations'),
    startConversation: (input: z.input<typeof startConversationSchema>) =>
      request<ConversationSummary>('POST', '/v1/conversations', input),
    myListings: () => request<MyListing[]>('GET', '/v1/me/listings'),
    savePushToken: (input: PushTokenInput) => request<void>('PUT', '/v1/me/push-token', input),
    deletePushToken: (token: string) => request<void>('DELETE', '/v1/me/push-token', { token }),
    /** Account hamesha ke liye delete — iske baad token bekaar (401) */
    deleteAccount: () => request<void>('DELETE', '/v1/me'),
    /** Listing ya chat ke doosre member ki report */
    report: (input: z.input<typeof createReportSchema>) =>
      request<ReportResponse>('POST', '/v1/reports', input),
    updateListingStatus: (id: string, status: UpdateListingStatus['status']) =>
      request<ListingDetail>('PATCH', `/v1/listings/${id}/status`, { status }),

    listListings: (query: Partial<ListListingsQuery> = {}) =>
      request<ListingsPage>('GET', '/v1/listings', undefined, query),
    getListing: (id: string) => request<ListingDetail>('GET', `/v1/listings/${id}`),
    /** Masked call — number nahi milta, server provider se jodta hai */
    callListing: (id: string) => request<CallResponse>('POST', `/v1/listings/${id}/call`),
    createListing: (input: z.input<typeof createListingSchema>) =>
      request<ListingDetail>('POST', '/v1/listings', input),
    /** Apni listing edit — poora form (create jaisa) */
    updateListing: (id: string, input: z.input<typeof createListingSchema>) =>
      request<ListingDetail>('PUT', `/v1/listings/${id}`, input),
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
