import React from 'react';
import { useTranslation } from 'react-i18next';
import { User, Mail, Phone, ArrowRight } from 'lucide-react';
import { CheckoutFormValues, CheckoutFormErrors } from '../../types/checkout';

interface ContactStepProps {
  values: CheckoutFormValues;
  errors: CheckoutFormErrors;
  onChange: (field: keyof CheckoutFormValues, value: string) => void;
  onNext: () => void;
}

export const ContactStep: React.FC<ContactStepProps> = ({
  values,
  errors,
  onChange,
  onNext,
}) => {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.dir() === 'rtl';

  return (
    <div className="space-y-6">
      <div className="border-b border-gray-100 pb-4">
        <h2 className="text-xl font-bold text-gray-900">
          <span>{t('checkout.personalDetails')}</span>
          <span className="text-sm font-normal text-gray-500 ms-2">({t('checkout.step1Title')})</span>
        </h2>
        <p className="text-sm text-gray-500 mt-1">{t('checkout.step1Desc')}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* First Name */}
        <div>
          <label htmlFor="firstName" className="block text-sm font-medium text-gray-700 mb-1">
            {t('checkout.firstName')}{' '}
            <span className="sr-only">({t('checkout.fullName')})</span>{' '}
            <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 start-0 ps-3.5 flex items-center pointer-events-none text-gray-400">
              <User className="w-4 h-4" aria-hidden="true" />
            </div>
            <input
              id="firstName"
              name="firstName"
              type="text"
              aria-label={`${t('checkout.firstName')} ${t('checkout.fullName')}`}
              value={values.firstName}
              onChange={(e) => onChange('firstName', e.target.value)}
              aria-invalid={errors.firstName ? 'true' : 'false'}
              className={`w-full min-h-[44px] ps-10 pe-3 py-2 text-sm bg-gray-50 border rounded-xl focus:bg-white focus:outline-none focus:ring-2 transition-colors ${
                errors.firstName
                  ? 'border-red-500 focus:ring-red-200'
                  : 'border-gray-200 focus:border-primary-500 focus:ring-primary-100'
              }`}
            />
          </div>
          {errors.firstName && (
            <p className="mt-1 text-xs text-red-600" role="alert">
              {errors.firstName}
            </p>
          )}
        </div>

        {/* Last Name */}
        <div>
          <label htmlFor="lastName" className="block text-sm font-medium text-gray-700 mb-1">
            {t('checkout.lastName')} <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 start-0 ps-3.5 flex items-center pointer-events-none text-gray-400">
              <User className="w-4 h-4" aria-hidden="true" />
            </div>
            <input
              id="lastName"
              name="lastName"
              type="text"
              value={values.lastName}
              onChange={(e) => onChange('lastName', e.target.value)}
              aria-invalid={errors.lastName ? 'true' : 'false'}
              className={`w-full min-h-[44px] ps-10 pe-3 py-2 text-sm bg-gray-50 border rounded-xl focus:bg-white focus:outline-none focus:ring-2 transition-colors ${
                errors.lastName
                  ? 'border-red-500 focus:ring-red-200'
                  : 'border-gray-200 focus:border-primary-500 focus:ring-primary-100'
              }`}
            />
          </div>
          {errors.lastName && (
            <p className="mt-1 text-xs text-red-600" role="alert">
              {errors.lastName}
            </p>
          )}
        </div>
      </div>

      {/* Email Address */}
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
          {t('checkout.email')} <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 start-0 ps-3.5 flex items-center pointer-events-none text-gray-400">
            <Mail className="w-4 h-4" aria-hidden="true" />
          </div>
          <input
            id="email"
            name="email"
            type="email"
            dir="ltr"
            value={values.email}
            onChange={(e) => onChange('email', e.target.value)}
            aria-invalid={errors.email ? 'true' : 'false'}
            className={`w-full min-h-[44px] ps-10 pe-3 py-2 text-sm bg-gray-50 border rounded-xl focus:bg-white focus:outline-none focus:ring-2 transition-colors ${
              errors.email
                ? 'border-red-500 focus:ring-red-200'
                : 'border-gray-200 focus:border-primary-500 focus:ring-primary-100'
            }`}
          />
        </div>
        {errors.email && (
          <p className="mt-1 text-xs text-red-600" role="alert">
            {errors.email}
          </p>
        )}
      </div>

      {/* Phone Number */}
      <div>
        <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1">
          {t('checkout.phone')} <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 start-0 ps-3.5 flex items-center pointer-events-none text-gray-400">
            <Phone className="w-4 h-4" aria-hidden="true" />
          </div>
          <input
            id="phone"
            name="phone"
            type="tel"
            dir="ltr"
            placeholder={t('checkout.phonePlaceholder')}
            value={values.phone}
            onChange={(e) => onChange('phone', e.target.value)}
            aria-invalid={errors.phone ? 'true' : 'false'}
            className={`w-full min-h-[44px] ps-10 pe-3 py-2 text-sm bg-gray-50 border rounded-xl focus:bg-white focus:outline-none focus:ring-2 transition-colors ${
              errors.phone
                ? 'border-red-500 focus:ring-red-200'
                : 'border-gray-200 focus:border-primary-500 focus:ring-primary-100'
            }`}
          />
        </div>
        {errors.phone && (
          <p className="mt-1 text-xs text-red-600" role="alert">
            {errors.phone}
          </p>
        )}
      </div>

      {/* Step 1 Actions */}
      <div className="pt-4 flex justify-end">
        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[44px] bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-xl shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 cursor-pointer"
        >
          <span>{t('checkout.nextStep')}</span>
          <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
