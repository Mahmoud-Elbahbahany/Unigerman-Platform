import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Product, Category } from '../../types/catalog';
import { useLanguage } from '../../hooks/useLanguage';
import { useTranslation } from 'react-i18next';
import { formatEgpPrice } from '../../utils/currency';
import { getProductImageUrl } from '../../api/catalog';
import { BookOpen, ArrowRight, ArrowLeft } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface ProductCardProps {
  product: Product;
  category?: Category;
  className?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  category,
  className,
}) => {
  const { lang, isRtl } = useLanguage();
  const { t } = useTranslation();
  const [imageError, setImageError] = useState(false);

  const title = lang === 'ar' ? product.titleAr : product.titleEn;
  const description = lang === 'ar' ? product.descriptionAr : product.descriptionEn;
  const categoryName = category
    ? lang === 'ar'
      ? category.nameAr
      : category.nameEn
    : product.categoryId;

  const formattedPrice = formatEgpPrice(product.priceEgp, lang);
  const detailUrl = `/${lang}/products/${product.slug}`;

  return (
    <article
      className={cn(
        'bg-white rounded-xl border border-gray-200 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between group',
        className
      )}
    >
      <div>
        {/* Card Header & Media */}
        <div className="relative aspect-video w-full bg-gray-100 overflow-hidden flex items-center justify-center">
          {product.hasImage && !imageError ? (
            <img
              src={getProductImageUrl(product.slug)}
              alt={title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              loading="lazy"
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-gray-400 p-4">
              <BookOpen className="w-10 h-10 mb-1 stroke-1" aria-hidden="true" />
              <span className="text-xs font-medium uppercase tracking-wider text-gray-500">
                UniGerman
              </span>
            </div>
          )}

          {/* Category Badge */}
          <span className="absolute top-3 start-3 inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-white/95 text-gray-800 shadow-xs backdrop-blur-xs">
            {categoryName}
          </span>
        </div>

        {/* Card Body */}
        <div className="p-5">
          <h2 className="text-lg font-bold text-gray-900 group-hover:text-primary-600 transition-colors line-clamp-2 mb-2 leading-snug">
            <Link to={detailUrl} className="focus-visible:outline-none focus-visible:underline">
              {title}
            </Link>
          </h2>
          <p className="text-sm text-gray-600 line-clamp-3 leading-relaxed">
            {description}
          </p>
        </div>
      </div>

      {/* Card Footer */}
      <div className="p-5 pt-0 mt-2 flex items-center justify-between border-t border-gray-100/80 pt-4">
        <div>
          <span className="text-xs text-gray-500 block">
            {lang === 'ar' ? 'السعر' : 'Price'}
          </span>
          <span className="text-base font-bold text-primary-700">
            {formattedPrice}
          </span>
        </div>

        <Link
          to={detailUrl}
          className="inline-flex items-center justify-center text-sm font-semibold text-primary-600 hover:text-primary-700 transition-colors rounded-lg p-2 min-h-[44px] min-w-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
          aria-label={`${t('catalog.viewDetails')} - ${title}`}
        >
          <span className="me-1">{t('catalog.viewDetails')}</span>
          {isRtl ? (
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
        </Link>
      </div>
    </article>
  );
};
