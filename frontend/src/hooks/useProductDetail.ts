import { useQuery } from '@tanstack/react-query';
import { getProductDetail } from '../api/catalog';
import { catalogKeys } from '../api/queryKeys';

export function useProductDetail(slug: string | undefined) {
  return useQuery({
    queryKey: catalogKeys.productDetail(slug || ''),
    queryFn: () => {
      if (!slug) throw new Error('Product slug is required');
      return getProductDetail(slug);
    },
    enabled: Boolean(slug),
    staleTime: 5 * 60 * 1000,
  });
}
