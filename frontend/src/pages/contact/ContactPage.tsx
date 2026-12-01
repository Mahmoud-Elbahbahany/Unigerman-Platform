import React from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Clock, ExternalLink, MapPin, Phone, Send, Sparkles } from 'lucide-react';
import { getCategories } from '../../api/catalog';
import { apiClient, ApiError } from '../../api/client';
import { useLanguage } from '../../hooks/useLanguage';
import { contactSchema, ContactFormData } from '../../schemas/contactSchema';

const MAPS = {
  'new-cairo': 'https://maps.google.com/?q=Capital+Mall+New+Cairo',
  maadi: 'https://maps.google.com/?q=El+Laselky+Maadi',
} as const;

export const ContactPage: React.FC = () => {
  const { t } = useTranslation();
  const { lang, isRtl } = useLanguage();
  const categories = useQuery({ queryKey: ['categories'], queryFn: getCategories });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: { branchId: 'maadi', companyWebsite: '' },
  });
  const [status, setStatus] = React.useState<'idle' | 'success' | 'error' | 'wait'>('idle');

  async function onSubmit(values: ContactFormData) {
    setStatus('idle');
    try {
      await apiClient('/contact/', { method: 'POST', body: JSON.stringify(values) });
      setStatus('success');
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        setStatus('wait');
        return;
      }
      setStatus('error');
      setError('root', { message: 'send failed' });
    }
  }

  return (
    <div className="bg-brand-page">
      <section className="relative overflow-hidden bg-brand-deep pb-14 pt-28 text-white sm:pb-16 sm:pt-32">
        <div className="pointer-events-none absolute end-0 top-0 h-96 w-96 rounded-full bg-brand-accent/20 blur-[120px]" />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-xs font-semibold text-brand-purple-soft/75">
            <Link to={`/${lang}`} className="hover:text-white">{t('nav.home')}</Link>
            <ChevronRight className="h-3.5 w-3.5 rtl-flip" aria-hidden="true" />
            <span className="text-white">{t('nav.contact')}</span>
          </nav>

          <div className="max-w-3xl space-y-3 text-start">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-accent/30 bg-brand-accent/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-accent-soft">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {isRtl ? 'فروع القاهرة والاستشارات' : 'Cairo Advisory Offices'}
            </span>
            <h1 className="text-3xl font-black tracking-tight text-white sm:text-5xl">
              {t('contactPage.title')}
            </h1>
            <p className="text-base leading-relaxed text-brand-purple-soft/85 sm:text-lg">
              {t('contactPage.intro')}
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left 5 cols: Advisory photo + Branch cards */}
          <div className="space-y-6 lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border border-brand-border bg-white shadow-card">
              <img
                src="/images/cairo-advisory.jpg"
                alt={isRtl ? 'مركز استشارات يوني جيرمان بالقاهرة' : 'UniGerman Cairo Advisory Center'}
                className="h-56 w-full object-cover"
              />
            </div>

            {(['newCairo', 'maadi'] as const).map((key) => (
              <section
                key={key}
                className="space-y-3 rounded-3xl border border-brand-border bg-white p-6 text-start shadow-card"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-purple-soft text-brand-primary">
                    <MapPin className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h2 className="text-lg font-bold text-brand-primary">
                    {t(`contactPage.${key}.name`)}
                  </h2>
                </div>
                <p className="text-sm text-brand-muted">{t(`contactPage.${key}.address`)}</p>
                <p className="flex items-center gap-2 text-xs font-semibold text-brand-text">
                  <Clock className="h-4 w-4 text-brand-accent" aria-hidden="true" />
                  <span>{t(`contactPage.${key}.hours`)}</span>
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <a
                    className="inline-flex min-h-[44px] items-center gap-1.5 font-mono text-sm font-bold text-brand-primary underline"
                    href={`tel:${String(t(`contactPage.${key}.phone`)).replace(/\s/g, '')}`}
                  >
                    <Phone className="h-4 w-4 text-brand-accent" aria-hidden="true" />
                    <span>{t(`contactPage.${key}.phone`)}</span>
                  </a>
                  <a
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-brand-accent underline"
                    href={MAPS[key === 'newCairo' ? 'new-cairo' : 'maadi']}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <span>{t(`contactPage.${key}.map`)}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </section>
            ))}
          </div>

          {/* Right 7 cols: Inquiry Form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="space-y-5 rounded-3xl border border-brand-border bg-white p-6 text-start shadow-card sm:p-8"
              noValidate
            >
              <label className="block text-sm font-bold text-brand-primary">
                {t('contactPage.form.name')}
                <input
                  {...register('name')}
                  className="mt-1.5 min-h-[44px] w-full rounded-input border border-brand-border bg-brand-page px-3.5 text-sm text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                />
              </label>
              {errors.name && (
                <p role="alert" className="text-sm font-medium text-brand-error">
                  {errors.name.message}
                </p>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-bold text-brand-primary">
                    {t('contactPage.form.email')}
                    <input
                      type="email"
                      {...register('email')}
                      className="mt-1.5 min-h-[44px] w-full rounded-input border border-brand-border bg-brand-page px-3.5 text-sm text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                    />
                  </label>
                  {errors.email && (
                    <p role="alert" className="mt-1 text-sm font-medium text-brand-error">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-bold text-brand-primary">
                    {t('contactPage.form.phone')}
                    <input
                      {...register('phone')}
                      className="mt-1.5 min-h-[44px] w-full rounded-input border border-brand-border bg-brand-page px-3.5 text-sm text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                    />
                  </label>
                  {errors.phone && (
                    <p role="alert" className="mt-1 text-sm font-medium text-brand-error">
                      {errors.phone.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-bold text-brand-primary">
                    {t('contactPage.form.branch')}
                    <select
                      {...register('branchId')}
                      className="mt-1.5 min-h-[44px] w-full rounded-input border border-brand-border bg-brand-page px-3.5 text-sm text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                    >
                      <option value="new-cairo">{t('contactPage.newCairo.name')}</option>
                      <option value="maadi">{t('contactPage.maadi.name')}</option>
                    </select>
                  </label>
                  {errors.branchId && (
                    <p role="alert" className="mt-1 text-sm font-medium text-brand-error">
                      {errors.branchId.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-bold text-brand-primary">
                    {t('contactPage.form.interest')}
                    <select
                      {...register('serviceInterest')}
                      className="mt-1.5 min-h-[44px] w-full rounded-input border border-brand-border bg-brand-page px-3.5 text-sm text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                    >
                      {(categories.data || []).map((category) => (
                        <option key={category.id} value={category.id}>
                          {lang === 'ar' ? category.nameAr : category.nameEn}
                        </option>
                      ))}
                    </select>
                  </label>
                  {errors.serviceInterest && (
                    <p role="alert" className="mt-1 text-sm font-medium text-brand-error">
                      {errors.serviceInterest.message}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-brand-primary">
                  {t('contactPage.form.message')}
                  <textarea
                    {...register('message')}
                    className="mt-1.5 min-h-[130px] w-full rounded-input border border-brand-border bg-brand-page p-3.5 text-sm text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  />
                </label>
                {errors.message && (
                  <p role="alert" className="mt-1 text-sm font-medium text-brand-error">
                    {errors.message.message}
                  </p>
                )}
              </div>

              <label aria-hidden="true" className="absolute left-[-9999px] h-px w-px overflow-hidden">
                {t('contactPage.form.website')}
                <input {...register('companyWebsite')} tabIndex={-1} autoComplete="off" />
              </label>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-button bg-brand-gradient px-6 text-sm font-bold text-white shadow-card transition-opacity disabled:opacity-60"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{isSubmitting ? t('contactPage.form.sending') : t('contactPage.form.submit')}</span>
              </button>

              {status === 'success' && (
                <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
                  {t('contactPage.form.success')}
                </p>
              )}
              {status === 'error' && (
                <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-brand-error">
                  {t('contactPage.form.error')}
                </p>
              )}
              {status === 'wait' && (
                <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-800">
                  {t('contactPage.form.wait')}
                </p>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
