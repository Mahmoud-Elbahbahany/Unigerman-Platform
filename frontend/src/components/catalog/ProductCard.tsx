import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Product, Category } from '../../types/catalog';
import { useLanguage } from '../../hooks/useLanguage';
import { formatEgpPrice } from '../../utils/currency';
import { QuantityStepper } from '../cart/QuantityStepper';
import { Card3D } from '../common/Card3D';
import { ArrowRight, ArrowLeft, BookOpen } from 'lucide-react';

interface ProductCardProps {
  product: Product;
  category?: Category;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, category }) => {
  const { t } = useTranslation();
  const { lang, isRtl } = useLanguage();
  const [imageError, setImageError] = useState(false);

  const title = lang === 'ar' ? product.titleAr : product.titleEn;
  const description = lang === 'ar' ? product.descriptionAr : product.descriptionEn;
  const categoryName = category ? (lang === 'ar' ? category.nameAr : category.nameEn) : null;
  const formattedPrice = formatEgpPrice(product.priceEgp, lang);

  const detailUrl = `/${lang}/courses/${product.slug}`;
  const imageUrl = `/api/v1/products/${product.slug}/image/`;

  return (
    <Card3D className="h-full">
    <article className="group card-lift h-full bg-white rounded-card border border-brand-border shadow-card flex flex-col justify-between overflow-hidden">
      <div>
        {/* Card Media Header */}
        <div className="relative aspect-video bg-gray-100 overflow-hidden">
          {product.hasImage && !imageError ? (
            <img
              src={imageUrl}
              alt={title}
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
              loading="lazy"
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-primary-50 to-primary-100/50 text-primary-400">
              <BookOpen className="w-10 h-10 mb-1 opacity-70" aria-hidden="true" />
              <span className="text-xs font-medium text-primary-600/70 select-none">
                UniGerman
              </span>
            </div>
          )}

          {categoryName && (
            <div className="absolute top-3 start-3">
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-white/90 backdrop-blur-sm text-primary-800 shadow-sm">
                {categoryName}
              </span>
            </div>
          )}
        </div>

        {/* Card Body */}
        <div className="p-5">
          <h2 className="text-lg font-bold text-gray-900 group-hover:text-primary-600 transition-colors line-clamp-2 mb-2 leading-snug">
            <Link to={detailUrl} className="relative z-10 block rounded-sm focus-visible:outline-none focus-visible:underline">
              {title}
            </Link>
          </h2>
          <p className="text-sm text-gray-600 line-clamp-3 leading-relaxed">
            {description}
          </p>
        </div>
      </div>

      {/* Card Footer */}
      <div className="p-5 pt-0 mt-2 flex flex-col gap-3 border-t border-gray-100/80 pt-4">
        <div className="flex items-center justify-between">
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

        {/* Stepper / Enroll Now Control */}
        <div className="w-full">
          <QuantityStepper
            product={{
              id: product.id,
              slug: product.slug,
              titleEn: product.titleEn,
              titleAr: product.titleAr,
              priceEgp: product.priceEgp,
              imageUrl: product.hasImage ? imageUrl : undefined,
            }}
          />
        </div>
      </div>
    </article>
    </Card3D>
  );
};
