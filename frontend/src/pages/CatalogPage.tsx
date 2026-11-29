import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useCatalog } from '../hooks/useCatalog';
import { CategoryPills } from '../components/catalog/CategoryPills';
import { ProductGrid } from '../components/catalog/ProductGrid';
import { AsyncStateBoundary } from '../components/common/AsyncStateBoundary';
import { SkeletonCard } from '../components/common/SkeletonCard';

export const CatalogPage: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get('search') ?? '';
  const {
    categories,
    filteredProducts,
    selectedCategoryId,
    toggleCategory,
    isLoading,
    isError,
    error,
    refetch,
    setSelectedCategoryId,
  } = useCatalog(null, search);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Catalog Hero Section */}
      <section className="text-center max-w-3xl mx-auto space-y-3">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
          {t('catalog.title')}
        </h1>
        <p className="text-base sm:text-lg text-gray-600 leading-relaxed">
          {t('catalog.subtitle')}
        </p>
      </section>

      <form role="search" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="catalog-search" className="block text-sm font-medium text-brand-text">
          {t('catalog.title')}
        </label>
        <input
          id="catalog-search"
          type="search"
          value={search}
          onChange={(event) => {
            const next = event.target.value;
            const params = new URLSearchParams(searchParams);
            if (next) params.set('search', next);
            else params.delete('search');
            setSearchParams(params, { replace: true });
          }}
          className="mt-1 w-full min-h-[44px] rounded-input border border-brand-border px-3"
        />
      </form>

      {/* Category Pills Bar */}
      <section aria-label="Filters">
        {isLoading ? (
          <div className="flex items-center gap-2 overflow-x-auto py-2">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonCard key={idx} variant="pill" />
            ))}
          </div>
        ) : (
          <CategoryPills
            categories={categories}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={toggleCategory}
          />
        )}
      </section>

      {/* Catalog Grid Area */}
      <section aria-label="Services Catalog">
        <AsyncStateBoundary
          isLoading={isLoading}
          isError={isError}
          error={error}
          onRetry={refetch}
          isEmpty={filteredProducts.length === 0}
          onEmptyAction={() => setSelectedCategoryId(null)}
        >
          <ProductGrid
            products={filteredProducts}
            categories={categories}
            onResetFilter={() => setSelectedCategoryId(null)}
          />
        </AsyncStateBoundary>
      </section>
    </div>
  );
};
