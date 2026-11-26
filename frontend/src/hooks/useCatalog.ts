import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getCategories, getProducts } from '../api/catalog';
import { catalogKeys } from '../api/queryKeys';

export function useCatalog(initialCategoryId?: string | null) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    initialCategoryId || null
  );

  const categoriesQuery = useQuery({
    queryKey: catalogKeys.categories(),
    queryFn: getCategories,
    staleTime: 5 * 60 * 1000,
  });

  const productsQuery = useQuery({
    queryKey: catalogKeys.products({ page_size: 100 }),
    queryFn: () => getProducts({ page_size: 100 }),
    staleTime: 5 * 60 * 1000,
  });

  const categories = categoriesQuery.data || [];
  const allProducts = productsQuery.data?.results || [];

  // Instant in-memory client-side single-select filtering (< 20ms)
  const filteredProducts = useMemo(() => {
    if (!selectedCategoryId) {
      return allProducts;
    }
    return allProducts.filter((product) => product.categoryId === selectedCategoryId);
  }, [allProducts, selectedCategoryId]);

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
