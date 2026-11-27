import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCart } from '../store/cartStore';
import { EmptyCartView } from '../components/cart/EmptyCartView';
import { CheckoutSummary } from '../components/cart/CheckoutSummary';
import { User, ShieldCheck } from 'lucide-react';

export const CheckoutPage: React.FC = () => {
  const { t } = useTranslation();
  const { isEmpty } = useCart();

  // Controlled form state to verify typed fields are preserved across cart item deletions (FR-011, SC-004)
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  if (isEmpty) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <EmptyCartView />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-8">
        {t('checkout.orderSummary')}
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Applicant Information Form */}
        <div className="lg:col-span-7 bg-white p-6 sm:p-8 rounded-2xl border border-gray-100 shadow-xs">
          <div className="flex items-center gap-2.5 mb-6 text-gray-900 font-bold text-lg border-b border-gray-100 pb-4">
            <User className="w-5 h-5 text-primary-600" aria-hidden="true" />
            <span>{t('checkout.personalDetails')}</span>
          </div>

          <form onSubmit={(e) => e.preventDefault()} className="space-y-5">
            <div>
              <label htmlFor="fullName" className="block text-sm font-semibold text-gray-700 mb-1.5">
                {t('checkout.fullName')}
              </label>
              <div className="relative">
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Karim El-Sayed"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent min-h-[44px] text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-gray-700 mb-1.5">
                {t('checkout.email')}
              </label>
              <div className="relative">
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. karim@example.com"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent min-h-[44px] text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="phone" className="block text-sm font-semibold text-gray-700 mb-1.5">
                {t('checkout.phone')}
              </label>
              <div className="relative">
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +20 100 123 4567"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent min-h-[44px] text-sm"
                />
              </div>
            </div>

            <div className="pt-4 flex items-center gap-2 text-xs text-gray-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>{t('footer.monetaryNotice')}</span>
            </div>
          </form>
        </div>

        {/* Right Column: Checkout Order Summary Table */}
        <div className="lg:col-span-5">
          <CheckoutSummary />
        </div>
      </div>
    </div>
  );
};
