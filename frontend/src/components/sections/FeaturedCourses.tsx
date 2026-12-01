import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { useCatalog } from '../../hooks/useCatalog';
import { ProductCard } from '../catalog/ProductCard';
import { SkeletonCard } from '../common/SkeletonCard';

export const FeaturedCourses: React.FC<{ lang: string }> = ({ lang }) => {
  const { t } = useTranslation();
  const isRtl = lang === 'ar';
  const { categories, filteredProducts, isLoading, isError, refetch } = useCatalog();
  const featured = filteredProducts.slice(0, 4);

  return (
    <section className="relative border-t border-brand-border/60 bg-brand-page py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end sm:mb-16">
          <div className="max-w-2xl text-start">
            <span className="mb-3 inline-flex items-center rounded-full border border-brand-accent/20 bg-brand-accent-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-accent">
              {isRtl ? 'الأكثر إقبالاً' : 'Popular Programs'}
            </span>
            <h2 className="text-3xl font-black leading-tight tracking-tight text-brand-primary sm:text-4xl md:text-5xl">
              {isRtl ? 'الدورات والباقات المختارة' : 'Featured Courses & Packages'}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-brand-muted sm:text-base">
              {isRtl
                ? 'استكشف باقات اللغة الألمانية والاستشارات الأكاديمية بأسعار ثابتة بالجنيه المصري.'
                : 'Explore our flagship German language cohorts, Uni-Assist audits, and complete student visa packages in EGP.'}
            </p>
          </div>

          <Link
            to={`/${lang}/courses`}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 self-start rounded-button bg-brand-gradient px-5 text-sm font-bold text-white shadow-card md:self-end"
          >
            <span>{isRtl ? 'تصفح كل الباقات' : 'Explore Full Catalog'}</span>
            <ArrowRight className="h-4 w-4 rtl-flip" aria-hidden="true" />
          </Link>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 sm:gap-7" aria-busy="true">
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : isError ? (
          <div role="alert" className="rounded-2xl border border-brand-border bg-white p-8 text-center">
            <p className="mb-4 text-sm font-semibold text-brand-text">{t('home.retry')}</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex min-h-[44px] items-center rounded-button bg-brand-primary px-5 text-sm font-bold text-white"
            >
              {t('states.retry')}
            </button>
          </div>
        ) : featured.length === 0 ? (
          <div className="rounded-2xl border border-brand-border bg-white p-8 text-center">
            <p className="text-sm text-brand-muted">{t('home.empty')}</p>
            <Link
              to={`/${lang}/courses`}
              className="mt-4 inline-flex min-h-[44px] items-center rounded-button bg-brand-primary px-5 text-sm font-bold text-white"
            >
              {t('hero.explore')}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 sm:gap-7">
            {featured.map((product) => (
              <ProductCard
                key={product.slug}
                product={product}
                category={categories.find((c) => c.id === product.categoryId)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
