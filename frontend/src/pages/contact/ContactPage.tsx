import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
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
  const { lang } = useLanguage();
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
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-2">{t('contactPage.title')}</h1>
      <p className="mb-6 text-gray-600">{t('contactPage.intro')}</p>
      <div className="grid gap-4 md:grid-cols-2 mb-8">
        {(['newCairo', 'maadi'] as const).map((key) => (
          <section key={key} className="border border-gray-200 rounded-2xl p-4 bg-white">
            <h2 className="font-semibold text-lg">{t(`contactPage.${key}.name`)}</h2>
            <p>{t(`contactPage.${key}.address`)}</p>
            <p>{t(`contactPage.${key}.hours`)}</p>
            <p>
              <a className="underline min-h-[44px] inline-flex items-center" href={`tel:${String(t(`contactPage.${key}.phone`)).replace(/\s/g, '')}`}>
                {t(`contactPage.${key}.phone`)}
              </a>
            </p>
            <a className="inline-flex items-center min-h-[44px] text-primary-700 underline" href={MAPS[key === 'newCairo' ? 'new-cairo' : 'maadi']} target="_blank" rel="noreferrer">
              {t(`contactPage.${key}.map`)}
            </a>
          </section>
        ))}
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 bg-white border border-gray-200 rounded-2xl p-4" noValidate>
        <label className="block">{t('contactPage.form.name')}<input {...register('name')} className="mt-1 w-full min-h-[44px] border rounded-lg px-3" /></label>
        {errors.name && <p className="text-red-700 text-sm">{errors.name.message}</p>}
        <label className="block">{t('contactPage.form.email')}<input type="email" {...register('email')} className="mt-1 w-full min-h-[44px] border rounded-lg px-3" /></label>
        <label className="block">{t('contactPage.form.phone')}<input {...register('phone')} className="mt-1 w-full min-h-[44px] border rounded-lg px-3" /></label>
        <label className="block">{t('contactPage.form.branch')}
          <select {...register('branchId')} className="mt-1 w-full min-h-[44px] border rounded-lg px-3">
            <option value="new-cairo">{t('contactPage.newCairo.name')}</option>
            <option value="maadi">{t('contactPage.maadi.name')}</option>
          </select>
        </label>
        <label className="block">{t('contactPage.form.interest')}
          <select {...register('serviceInterest')} className="mt-1 w-full min-h-[44px] border rounded-lg px-3">
            {(categories.data || []).map((category) => (
              <option key={category.id} value={category.id}>{lang === 'ar' ? category.nameAr : category.nameEn}</option>
            ))}
          </select>
        </label>
        <label className="block">{t('contactPage.form.message')}<textarea {...register('message')} className="mt-1 w-full min-h-[120px] border rounded-lg px-3" /></label>
        <label className="absolute left-[-9999px] h-px w-px overflow-hidden">{t('contactPage.form.website')}<input {...register('companyWebsite')} tabIndex={-1} autoComplete="off" /></label>
        <button type="submit" disabled={isSubmitting} className="min-h-[44px] px-4 rounded-lg bg-primary-600 text-white disabled:opacity-60">
          {isSubmitting ? t('contactPage.form.sending') : t('contactPage.form.submit')}
        </button>
        {status === 'success' && <p role="status">{t('contactPage.form.success')}</p>}
        {status === 'error' && <p role="alert">{t('contactPage.form.error')}</p>}
        {status === 'wait' && <p role="alert">{t('contactPage.form.wait')}</p>}
      </form>
    </div>
  );
};
