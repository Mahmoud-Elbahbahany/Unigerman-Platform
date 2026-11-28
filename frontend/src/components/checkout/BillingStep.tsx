import React from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, Globe, ArrowLeft, Loader2, CheckCircle2 } from 'lucide-react';
import { CheckoutFormValues, CheckoutFormErrors } from '../../types/checkout';
import { LegalConsentAccordion } from './LegalConsentAccordion';

interface BillingStepProps {
  values: CheckoutFormValues;
  errors: CheckoutFormErrors;
  onChange: (field: keyof CheckoutFormValues, value: any) => void;
  onPrev: () => void;
  onSubmit: () => void;
  isSubmitting: boolean;
}

export const BillingStep: React.FC<BillingStepProps> = ({
  values,
  errors,
  onChange,
  onPrev,
  onSubmit,
  isSubmitting,
}) => {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.dir() === 'rtl';

  return (
    <div className="space-y-6">
      <div className="border-b border-gray-100 pb-4">
        <h2 className="text-xl font-bold text-gray-900">{t('checkout.step2Title')}</h2>
        <p className="text-sm text-gray-500 mt-1">{t('checkout.step2Desc')}</p>
      </div>

      {/* Billing Address */}
      <div>
        <label htmlFor="billingAddress" className="block text-sm font-medium text-gray-700 mb-1">
          {t('checkout.billingAddress')} <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <div className="absolute top-3 start-0 ps-3.5 flex items-center pointer-events-none text-gray-400">
            <MapPin className="w-4 h-4" aria-hidden="true" />
          </div>
          <textarea
            id="billingAddress"
            name="billingAddress"
            rows={2}
            placeholder={t('checkout.billingAddressPlaceholder')}
            value={values.billingAddress}
            onChange={(e) => onChange('billingAddress', e.target.value)}
            aria-invalid={errors.billingAddress ? 'true' : 'false'}
            className={`w-full min-h-[64px] ps-10 pe-3 py-2 text-sm bg-gray-50 border rounded-xl focus:bg-white focus:outline-none focus:ring-2 transition-colors ${
              errors.billingAddress
                ? 'border-red-500 focus:ring-red-200'
                : 'border-gray-200 focus:border-primary-500 focus:ring-primary-100'
            }`}
          />
        </div>
        {errors.billingAddress && (
          <p className="mt-1 text-xs text-red-600" role="alert">
            {errors.billingAddress}
          </p>
        )}
      </div>

      {/* Billing Country */}
      <div>
        <label htmlFor="billingCountry" className="block text-sm font-medium text-gray-700 mb-1">
          {t('checkout.billingCountry')}
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 start-0 ps-3.5 flex items-center pointer-events-none text-gray-400">
            <Globe className="w-4 h-4" aria-hidden="true" />
          </div>
          <input
            id="billingCountry"
            name="billingCountry"
            type="text"
            value="Egypt"
            readOnly
            className="w-full min-h-[44px] ps-10 pe-3 py-2 text-sm bg-gray-100 border border-gray-200 rounded-xl text-gray-600 cursor-not-allowed select-none"
          />
        </div>
        <p className="mt-1 text-xs text-gray-500">{t('checkout.egyptOnlyNotice')}</p>
        {errors.billingCountry && (
          <p className="mt-1 text-xs text-red-600" role="alert">
            {errors.billingCountry}
          </p>
        )}
      </div>

      {/* Legal Consent Accordion */}
      <LegalConsentAccordion />

      {/* Affirmative Consent Checkbox (Unchecked by default) */}
      <div className="rounded-xl border border-gray-200 p-4 bg-gray-50/50">
        <label className="flex items-start gap-3 cursor-pointer select-none min-h-[44px]">
          <input
            id="termsAgreed"
            name="termsAgreed"
            type="checkbox"
            checked={values.termsAgreed}
            onChange={(e) => onChange('termsAgreed', e.target.checked)}
            aria-invalid={errors.termsAgreed ? 'true' : 'false'}
            className="mt-1 w-4 h-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500 cursor-pointer"
          />
          <span className="text-xs sm:text-sm text-gray-800 leading-snug">
            {t('checkout.legalConsentCheckbox')} <span className="text-red-500">*</span>
          </span>
        </label>
        {errors.termsAgreed && (
          <p className="mt-2 text-xs text-red-600 font-medium" role="alert">
            {errors.termsAgreed}
          </p>
        )}
      </div>

      {/* Step 2 Actions */}
      <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <button
          type="button"
          onClick={onPrev}
          disabled={isSubmitting}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 font-medium rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-gray-200 cursor-pointer"
        >
          <ArrowLeft className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
          <span>{t('checkout.prevStep')}</span>
        </button>

        <button
          type="button"
          onClick={onSubmit}
          disabled={isSubmitting}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[44px] bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white font-medium rounded-xl shadow-xs transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>{t('checkout.submitting')}</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>{t('checkout.placeOrder')}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
