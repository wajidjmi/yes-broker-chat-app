import { ApiError, type ApiClient } from '@yes-broker/api-client';
import type { ListingCard, ListListingsQuery } from '@yes-broker/schemas';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Home aur Search dono — cursor/limit hook khud sambhalta hai */
export type FeedFilters = Partial<Omit<ListListingsQuery, 'cursor' | 'limit' | 'radiusKm'>>;

interface FeedState {
  items: ListingCard[];
  /** Kitni mili (pehle page se) */
  total: number | null;
  nextCursor: string | null;
  loading: boolean;
  refreshing: boolean;
  loadingMore: boolean;
  error: string | null;
}

const initial: FeedState = {
  items: [],
  total: null,
  nextCursor: null,
  loading: true,
  refreshing: false,
  loadingMore: false,
  error: null,
};

/**
 * Feed: filters badle to pehla page, neeche scroll pe agla (cursor), pull-to-refresh.
 * Purane filters ka jawab late aaye to ignore (race-safe).
 */
export function useListingsFeed(api: Pick<ApiClient, 'listListings'>, filters: FeedFilters) {
  const [state, setState] = useState<FeedState>(initial);
  const requestId = useRef(0);
  const key = JSON.stringify(filters);

  const load = useCallback(
    async (mode: 'first' | 'refresh' | 'more', cursor?: string | null) => {
      const id = ++requestId.current;
      setState((s) => ({
        ...s,
        loading: mode === 'first',
        refreshing: mode === 'refresh',
        loadingMore: mode === 'more',
        error: null,
        ...(mode === 'first' && { items: [], nextCursor: null, total: null }),
      }));
      try {
        const page = await api.listListings({ ...JSON.parse(key), ...(cursor && { cursor }) });
        if (id !== requestId.current) return;
        setState((s) => ({
          items: mode === 'more' ? [...s.items, ...page.items] : page.items,
          total: mode === 'more' ? s.total : page.total,
          nextCursor: page.nextCursor,
          loading: false,
          refreshing: false,
          loadingMore: false,
          error: null,
        }));
      } catch (e) {
        if (id !== requestId.current) return;
        setState((s) => ({
          ...s,
          loading: false,
          refreshing: false,
          loadingMore: false,
          error:
            e instanceof ApiError ? e.message : "Couldn't load listings. Check your connection.",
        }));
      }
    },
    [api, key],
  );

  useEffect(() => {
    void load('first');
  }, [load]);

  return {
    ...state,
    refresh: () => load('refresh'),
    loadMore: () => {
      if (state.nextCursor && !state.loadingMore && !state.loading)
        void load('more', state.nextCursor);
    },
  };
}
