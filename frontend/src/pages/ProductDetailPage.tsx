import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useProductDetail } from '../hooks/useProductDetail';
import { useLanguage } from '../hooks/useLanguage';
import { formatEgpPrice } from '../utils/currency';
import { getProductImageUrl } from '../api/catalog';
import { ApiError } from '../api/client';
import { SkeletonCard } from '../components/common/SkeletonCard';
import { ErrorCard } from '../components/common/ErrorCard';
import { NotFoundPage } from './NotFoundPage';
import { BookOpen, ArrowLeft, ArrowRight, ShieldCheck, Clock, CheckCircle } from 'lucide-react';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { t } = useTranslation();
  const { lang, isRtl } = useLanguage();
  const [imageError, setImageError] = useState(false);

  const { data: product, isLoading, isError, error, refetch } = useProductDetail(slug);

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <SkeletonCard variant="detail" />
      </div>
    );
  }

  // Handle 404 cleanly
  if (isError && error instanceof ApiError && error.status === 404) {
    return <NotFoundPage />;
  }

  // Handle general network / server error
  if (isError || !product) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <ErrorCard message={error?.message} onRetry={() => refetch()} />
      </div>
    );
  }

  const title = lang === 'ar' ? product.titleAr : product.titleEn;
  const description = lang === 'ar' ? product.descriptionAr : product.descriptionEn;
  const formattedPrice = formatEgpPrice(product.priceEgp, lang);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumb / Back Link */}
      <nav aria-label="Breadcrumb">
        <Link
          to={`/${lang}`}
          className="inline-flex items-center text-sm font-medium text-gray-500 hover:text-primary-600 transition-colors rounded-lg p-2 min-h-[44px]"
        >
          {isRtl ? (
            <ArrowRight className="w-4 h-4 me-1.5 shrink-0" aria-hidden="true" />
          ) : (
            <ArrowLeft className="w-4 h-4 me-1.5 shrink-0" aria-hidden="true" />
          )}
          <span>{t('states.backToCatalog')}</span>
        </Link>
      </nav>

      {/* Main Content Layout */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-6 sm:p-8">
          {/* Media Presentation */}
          <div className="aspect-video sm:aspect-square w-full bg-gray-100 rounded-xl overflow-hidden flex items-center justify-center relative">
            {product.hasImage && !imageError ? (
              <img
                src={getProductImageUrl(product.slug)}
                alt={title}
                className="w-full h-full object-cover"
                onError={() => setImageError(true)}
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-gray-400 p-6 text-center">
                <BookOpen className="w-16 h-16 mb-2 stroke-1 text-primary-400" aria-hidden="true" />
                <span className="text-sm font-semibold text-gray-600">UniGerman Platform</span>
                <span className="text-xs text-gray-400 mt-1">Official Educational Syllabus</span>
              </div>
            )}
          </div>

          {/* Details & Actions */}
          <div className="flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-primary-50 text-primary-700">
                {product.categoryId}
              </span>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight leading-snug">
                {title}
              </h1>

              <div className="pt-2">
                <span className="text-xs text-gray-500 block uppercase font-medium tracking-wider">
                  {lang === 'ar' ? 'السعر الشامل والمعلن' : 'Transparent Package Price'}
                </span>
                <div className="text-3xl font-black text-primary-700 mt-1">
                  {formattedPrice}
                </div>
              </div>

              {/* Service Highlights */}
              <div className="grid grid-cols-1 gap-2.5 pt-4 border-t border-gray-100 text-sm text-gray-600">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'خدمة معيارية مضمونة الجودة' : 'Standardized Quality Assured Service'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'معتمدة للجامعات والسفارة الألمانية' : 'Compliant with German Embassy Requirements'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-primary-600 shrink-0" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'متابعة وإشراف مباشر من مستشارينا' : 'Dedicated Consultation Support'}</span>
                </div>
              </div>
            </div>

            {/* Description / Syllabus Section */}
            <div className="pt-6 border-t border-gray-100">
              <h2 className="text-sm font-bold uppercase tracking-wider text-gray-900 mb-2">
                {lang === 'ar' ? 'تفاصيل ومحتوى الخدمة' : 'Service Syllabus & Description'}
              </h2>
              <div className="prose prose-sm text-gray-700 leading-relaxed max-w-none whitespace-pre-line">
                {description}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
