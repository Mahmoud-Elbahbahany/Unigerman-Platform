import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getCategories, getProducts } from '../api/catalog';
import { catalogKeys } from '../api/queryKeys';

export function useCatalog(initialCategoryId?: string | null, searchText = '') {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    initialCategoryId || null
  );

  const categoriesQuery = useQuery({
    queryKey: catalogKeys.categories(),
    queryFn: getCategories,
    staleTime: 5 * 60 * 1000,
  });

  const productsQuery = useQuery({
    queryKey: catalogKeys.products({ page_size: 20 }),
    queryFn: async () => {
      const first = await getProducts({ page_size: 20, page: 1 });
      const results = [...first.results];
      const pageCount = Math.ceil(first.count / 20);
      for (let page = 2; page <= pageCount; page += 1) {
        const next = await getProducts({ page_size: 20, page });
        results.push(...next.results);
      }
      return { ...first, results };
    },
    staleTime: 5 * 60 * 1000,
  });

  const categories = categoriesQuery.data || [];
  const allProducts = productsQuery.data?.results || [];

  // Instant in-memory client-side single-select filtering (< 20ms)
  const filteredProducts = useMemo(() => {
    const needle = searchText.trim().toLowerCase();
    return allProducts.filter((product) => {
      const inCategory = !selectedCategoryId || product.categoryId === selectedCategoryId;
      const haystack = `${product.titleEn} ${product.titleAr}`.toLowerCase();
      const matchesSearch = needle.length === 0 || haystack.includes(needle);
      return inCategory && matchesSearch;
    });
  }, [allProducts, selectedCategoryId, searchText]);

  const toggleCategory = (categoryId: string) => {
    setSelectedCategoryId((current) => (current === categoryId ? null : categoryId));
  };

  const isLoading = categoriesQuery.isLoading || productsQuery.isLoading;
  const isError = categoriesQuery.isError || productsQuery.isError;
  const error = categoriesQuery.error || productsQuery.error;

  const refetch = () => {
    categoriesQuery.refetch();
    productsQuery.refetch();
  };

  return {
    categories,
    allProducts,
    filteredProducts,
    selectedCategoryId,
    setSelectedCategoryId,
    toggleCategory,
    isLoading,
    isError,
    error: error as Error | null,
    refetch,
  };
}
