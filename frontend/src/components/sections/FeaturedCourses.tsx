import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useCatalog } from '../../hooks/useCatalog';
import { useLanguage } from '../../hooks/useLanguage';

export const FeaturedCourses: React.FC<{ lang: string }> = ({ lang }) => {
  const { t } = useTranslation();
  const { lang: active } = useLanguage();
  const { filteredProducts, isLoading, isError, refetch } = useCatalog();
  return (
    <section className="px-4 py-8" aria-busy={isLoading}>
      <h2 className="text-2xl font-semibold">{t('home.courses')}</h2>
      {isLoading && <p role="status">{t('home.loading')}</p>}
      {isError && <button type="button" className="min-h-[44px]" onClick={() => refetch()}>{t('home.retry')}</button>}
      {!isLoading && !isError && filteredProducts.length === 0 && <p>{t('home.empty')}</p>}
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {filteredProducts.slice(0, 4).map((product) => (
          <li key={product.id} className="rounded-card bg-white p-4 shadow-card">
            <Link to={`/${lang}/courses/${product.slug}`}>{active === 'ar' ? product.titleAr : product.titleEn}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
};
