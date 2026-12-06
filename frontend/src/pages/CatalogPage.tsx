import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Search, Sparkles } from 'lucide-react';
import { useCatalog } from '../hooks/useCatalog';
import { useLanguage } from '../hooks/useLanguage';
import { CategoryPills } from '../components/catalog/CategoryPills';
import { ProductGrid } from '../components/catalog/ProductGrid';
import { AsyncStateBoundary } from '../components/common/AsyncStateBoundary';
import { SkeletonCard } from '../components/common/SkeletonCard';

export const CatalogPage: React.FC = () => {
  const { t } = useTranslation();
  const { lang, isRtl } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get('search') ?? '';
  const initialCategory = searchParams.get('category');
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
  } = useCatalog(initialCategory, search);

  const handleSelectCategory = (categoryId: string | null) => {
    const next = selectedCategoryId === categoryId ? null : categoryId;
    if (categoryId === null) setSelectedCategoryId(null);
    else toggleCategory(categoryId);
    const params = new URLSearchParams(searchParams);
    if (next) params.set('category', next);
    else params.delete('category');
    setSearchParams(params, { replace: true });
  };

  return (
    <div className="bg-brand-page">
      {/* Dark Hero Banner matching Demo */}
      <section className="relative overflow-hidden bg-brand-deep pb-14 pt-28 text-white sm:pb-16 sm:pt-32">
        <div className="pointer-events-none absolute end-0 top-0 h-96 w-96 rounded-full bg-brand-accent/20 blur-[120px]" />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-xs font-semibold text-brand-purple-soft/75">
            <Link to={`/${lang}`} className="hover:text-white">
              {t('nav.home')}
            </Link>
            <ChevronRight className="h-3.5 w-3.5 rtl-flip" aria-hidden="true" />
            <span className="text-white">{t('nav.catalog')}</span>
          </nav>

          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-3xl space-y-3 text-start">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-accent/30 bg-brand-accent/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-accent-soft">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {isRtl ? 'الكتالوج الأكاديمي المعتمد' : 'Accredited Academic Catalog'}
              </span>
              <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl md:text-5xl">
                {t('catalog.title')}
              </h1>
              <p className="text-base leading-relaxed text-brand-purple-soft/85 sm:text-lg">
                {t('catalog.subtitle')}
              </p>
            </div>

            {!isLoading && !isError && (
              <div className="shrink-0 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md">
                {isRtl
                  ? `عرض ${filteredProducts.length} خدمة`
                  : `Showing ${filteredProducts.length} services`}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <form
          role="search"
          onSubmit={(event) => event.preventDefault()}
          className="rounded-2xl border border-brand-border bg-white p-4 shadow-card sm:p-5"
        >
          <label htmlFor="catalog-search" className="block text-sm font-bold text-brand-primary">
            {t('catalog.searchLabel')}
          </label>
          <div className="relative mt-2">
            <Search
              className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted"
              aria-hidden="true"
            />
            <input
              id="catalog-search"
              name="search"
              type="search"
              placeholder={t('catalog.searchPlaceholder')}
              value={search}
              onChange={(event) => {
                const next = event.target.value;
                const params = new URLSearchParams(searchParams);
                if (next) params.set('search', next);
                else params.delete('search');
                setSearchParams(params, { replace: true });
              }}
              className="min-h-[44px] w-full rounded-input border border-brand-border bg-brand-page pe-4 ps-10 text-sm text-brand-text placeholder:text-brand-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>
        </form>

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
              onSelectCategory={handleSelectCategory}
            />
          )}
        </section>

        <section aria-label="Services Catalog">
          <AsyncStateBoundary
            isLoading={isLoading}
            isError={isError}
            error={
              error
                ? new Error(
                    isRtl
                      ? 'تعذر تحميل الخدمات حالياً. يرجى المحاولة مرة أخرى.'
                      : 'Unable to load services right now. Please try again.'
                  )
                : null
            }
            onRetry={refetch}
            isEmpty={filteredProducts.length === 0}
            onEmptyAction={() => {
              setSelectedCategoryId(null);
              setSearchParams({});
            }}
          >
            <ProductGrid
              products={filteredProducts}
              categories={categories}
              onResetFilter={() => {
                setSelectedCategoryId(null);
                setSearchParams({});
              }}
            />
          </AsyncStateBoundary>
        </section>
      </div>
    </div>
  );
};
