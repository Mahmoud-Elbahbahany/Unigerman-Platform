import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { useProductDetail } from '../hooks/useProductDetail';
import { getCategories, getProductImageUrl } from '../api/catalog';
import { catalogKeys } from '../api/queryKeys';
import { useLanguage } from '../hooks/useLanguage';
import { formatEgpPrice } from '../utils/currency';
import { ErrorCard } from '../components/common/ErrorCard';
import { QuantityStepper } from '../components/cart/QuantityStepper';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle,
  ShieldCheck,
  Clock,
  AlertCircle,
} from 'lucide-react';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { t } = useTranslation();
  const { lang, isRtl } = useLanguage();
  const [imageError, setImageError] = useState(false);

  const { data: product, isLoading, isError, error, refetch } = useProductDetail(slug);
  const { data: categories } = useQuery({
    queryKey: catalogKeys.categories(),
    queryFn: getCategories,
  });
  const category = categories?.find((item) => item.id === product?.categoryId);
  const categoryLabel = category ? (lang === 'ar' ? category.nameAr : category.nameEn) : '';
  const title = product ? (lang === 'ar' ? product.titleAr : product.titleEn) : '';
  const description = product ? (lang === 'ar' ? product.descriptionAr : product.descriptionEn) : '';

  useEffect(() => {
    if (!title) return;
    document.title = `${title} | UniGerman`;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', description.slice(0, 160));
  }, [title, description]);

  if (isLoading) {
    return (
      <div
        role="status"
        aria-label="Loading product details..."
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12"
      >
        <div className="mb-6 h-6 w-36 bg-gray-200 animate-pulse rounded-md" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          <div className="aspect-video md:aspect-[4/3] w-full bg-gray-200 animate-pulse rounded-2xl" />
          <div className="space-y-4">
            <div className="h-6 w-24 bg-gray-200 animate-pulse rounded-full" />
            <div className="h-10 w-3/4 bg-gray-200 animate-pulse rounded-md" />
            <div className="h-8 w-1/3 bg-gray-200 animate-pulse rounded-md" />
            <div className="space-y-2 pt-4">
              <div className="h-4 w-full bg-gray-200 animate-pulse rounded-sm" />
              <div className="h-4 w-5/6 bg-gray-200 animate-pulse rounded-sm" />
              <div className="h-4 w-4/6 bg-gray-200 animate-pulse rounded-sm" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Not Found / 404 State
  if (error && 'status' in error && error.status === 404) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="w-8 h-8" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">{t('states.serviceNotFound')}</h1>
        <p className="text-gray-600 mb-6">{t('states.serviceNotFoundDesc')}</p>
        <Link
          to={`/${lang}`}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 text-white font-medium hover:bg-primary-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        >
          {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          {t('states.backToCatalog')}
        </Link>
      </div>
    );
  }

  // General Network / 500 Error State
  if (isError || !product) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <ErrorCard
          message={error?.message || t('states.connectionError')}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const formattedPrice = formatEgpPrice(product.priceEgp, lang);
  const imageUrl = getProductImageUrl(product.slug);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Back to Catalog Breadcrumb */}
      <nav className="mb-6">
        <Link
          to={`/${lang}`}
          className="inline-flex items-center text-sm font-semibold text-gray-600 hover:text-primary-600 transition-colors rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 min-h-[44px]"
        >
          {isRtl ? (
            <ArrowRight className="w-4 h-4 me-1.5 shrink-0" aria-hidden="true" />
          ) : (
            <ArrowLeft className="w-4 h-4 me-1.5 shrink-0" aria-hidden="true" />
          )}
          <span>{t('states.backToCatalog')}</span>
        </Link>
      </nav>

      {/* Main Content Grid */}
      <div className="bg-white rounded-3xl border border-gray-200/80 shadow-sm overflow-hidden p-6 sm:p-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-start">
          {/* Product Media Column */}
          <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-gray-100 border border-gray-100 shadow-sm">
            {product.hasImage && !imageError ? (
              <img
                src={imageUrl}
                alt={title}
                className="w-full h-full object-cover"
                onError={() => setImageError(true)}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-primary-50 to-primary-100/50 text-primary-400 p-6 text-center">
                <BookOpen className="w-16 h-16 mb-2 opacity-70" aria-hidden="true" />
                <span className="text-sm font-semibold text-gray-600">UniGerman Platform</span>
                <span className="text-xs text-gray-400 mt-1">Official Educational Syllabus</span>
              </div>
            )}
          </div>

          {/* Details & Actions */}
          <div className="flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-primary-50 text-primary-700">
                {categoryLabel || t('catalog.category')}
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

              {/* Action: Quantity Stepper & Enrollment */}
              <div className="pt-3">
                <QuantityStepper
                  product={{
                    id: product.id,
                    slug: product.slug,
                    titleEn: product.titleEn,
                    titleAr: product.titleAr,
                    priceEgp: product.priceEgp,
                    imageUrl: product.hasImage ? imageUrl : undefined,
                  }}
                  variant="detail"
                />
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
              <section className="mt-6 space-y-3">
                <h2 className="text-lg font-semibold">{t('catalog.roadmapTitle')}</h2>
                <p>{t('catalog.roadmapFallback')}</p>
                <h2 className="text-lg font-semibold">{t('catalog.prereqTitle')}</h2>
                <p>{t('catalog.prereqFallback')}</p>
                <h2 className="text-lg font-semibold">{t('catalog.includedTitle')}</h2>
                <p>{t('catalog.includedFallback')}</p>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
