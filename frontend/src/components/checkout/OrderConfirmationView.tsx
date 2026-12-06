import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CheckCircle, ArrowRight, CreditCard, Ban, ExternalLink, Loader2 } from 'lucide-react';
import { CheckoutResponse } from '../../types/checkout';
import { SupportedLanguage } from '../../types/i18n';
import { formatEgpPrice } from '../../utils/currency';
import { orderService } from '../../services/orderService';

interface OrderConfirmationViewProps {
  order: CheckoutResponse;
  onCancelRequest?: (orderNumber: string) => void;
  canCancel?: boolean;
}

export const OrderConfirmationView: React.FC<OrderConfirmationViewProps> = ({
  order,
  onCancelRequest,
  canCancel = false,
}) => {
  const { t, i18n } = useTranslation();
  const currentLang = (i18n.language.startsWith('ar') ? 'ar' : 'en') as SupportedLanguage;
  const isRTL = currentLang === 'ar';
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const isDevSimulation = order.paymentUrl === 'dev-simulate';

  const handleSimulatePayment = async () => {
    setIsRedirecting(true);
    setPaymentError(null);
    try {
      await orderService.simulateDevPayment(order.orderNumber);
      window.location.href = `/${currentLang}/orders/${order.orderNumber}/`;
    } catch (err: unknown) {
      setIsRedirecting(false);
      setPaymentError(err instanceof Error ? err.message : t('checkout.paymentFailed'));
    }
  };

  const handleProceedToPayment = async () => {
    setIsRedirecting(true);
    setPaymentError(null);
    try {
      if (order.paymentUrl && order.paymentUrl.startsWith('http')) {
        window.location.href = order.paymentUrl;
        return;
      }
      // If relative URL or needs refresh, fetch via retryPayment endpoint
      const retryResult = await orderService.retryPayment(order.orderNumber);
      if (retryResult.paymentUrl && retryResult.paymentUrl.startsWith('http')) {
        window.location.href = retryResult.paymentUrl;
      } else {
        window.location.href = retryResult.paymentUrl || `/orders/${order.orderNumber}/`;
      }
    } catch (err: unknown) {
      setIsRedirecting(false);
      setPaymentError(err instanceof Error ? err.message : 'Failed to redirect to payment gateway.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-10 text-center">
      {/* Success Badge */}
      <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-6">
        <CheckCircle className="w-8 h-8" aria-hidden="true" />
      </div>

      <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mb-2">
        {t('checkout.orderPlacedTitle')}
      </h1>
      <p className="text-sm sm:text-base text-gray-600 mb-8">
        {t('checkout.orderPlacedSubtitle')}
      </p>

      {/* Order Details Card */}
      <div className="bg-gray-50 rounded-xl p-5 mb-8 text-start space-y-3 border border-gray-100">
        <div className="flex items-center justify-between">
          <span className="text-xs sm:text-sm text-gray-500">{t('checkout.orderReference')}</span>
          <span className="font-mono font-bold text-sm sm:text-base text-gray-900">
            {order.orderNumber}
          </span>
        </div>

        <div className="flex items-center justify-between border-t border-gray-200/60 pt-3">
          <span className="text-xs sm:text-sm text-gray-500">{t('checkout.orderStatus')}</span>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
            {t('checkout.statusPendingPayment')}
          </span>
        </div>

        <div className="flex items-center justify-between border-t border-gray-200/60 pt-3">
          <span className="text-xs sm:text-sm text-gray-500">{t('cart.total')}</span>
          <span className="text-lg font-bold text-primary-700">
            {formatEgpPrice(order.totalAmountEgp, currentLang)}
          </span>
        </div>
      </div>

      {/* Payment Gateway Handoff Notice & Primary Button */}
      <div className="p-5 rounded-xl bg-blue-50 border border-blue-100 text-start text-xs sm:text-sm text-blue-900 mb-6 space-y-3">
        <div className="flex items-start gap-3">
          <CreditCard className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold mb-1">{t('checkout.paymentNotice')}</p>
          </div>
        </div>
        {paymentError && (
          <p className="text-red-600 font-medium text-xs" role="alert">{paymentError}</p>
        )}
        <button
          type="button"
          onClick={isDevSimulation ? handleSimulatePayment : handleProceedToPayment}
          disabled={isRedirecting}
          className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-60"
        >
          {isRedirecting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              <span>{t('checkout.redirectingToPayment')}</span>
            </>
          ) : (
            <>
              <span>{isDevSimulation ? t('checkout.simulatePayment') : t('checkout.payNow')}</span>
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </>
          )}
        </button>
      </div>

      {/* Secondary Actions */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        {canCancel && onCancelRequest && (
          <button
            type="button"
            onClick={() => onCancelRequest(order.orderNumber)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] border border-red-200 text-red-600 hover:bg-red-50 font-medium rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-red-200"
          >
            <Ban className="w-4 h-4" aria-hidden="true" />
            <span>{t('checkout.cancelOrder')}</span>
          </button>
        )}

        <Link
          to="/"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[44px] bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium rounded-xl shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-gray-300 focus:ring-offset-2"
        >
          <span>{t('cart.browseCatalog')}</span>
          <ArrowRight className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
};
