import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './client';

/**
 * Global QueryClient instance with opinionated defaults:
 * - 5-minute stale time for catalog entities
 * - 10-minute garbage collection time
 * - 2 retries on network failures, 0 retries on 404
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000,    // 10 minutes
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status === 404) {
          return false;
        }
        return failureCount < 2;
      },
    },
  },
});

/**
 * Query key factory for catalog datasets
 */
export const catalogKeys = {
  all: ['catalog'] as const,
  categories: () => [...catalogKeys.all, 'categories'] as const,
  products: (params?: { category?: string; page_size?: number }) =>
    [...catalogKeys.all, 'products', params] as const,
  productDetail: (slug: string) =>
    [...catalogKeys.all, 'product', slug] as const,
};
