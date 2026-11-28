import React from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Loader2 } from 'lucide-react';

interface OrderCancelModalProps {
  isOpen: boolean;
  orderNumber: string;
  onClose: () => void;
  onConfirm: () => void;
  isLoading: boolean;
  error?: string | null;
}

export const OrderCancelModal: React.FC<OrderCancelModalProps> = ({
  isOpen,
  orderNumber,
  onClose,
  onConfirm,
  isLoading,
  error,
}) => {
  const { t } = useTranslation();

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-modal-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl max-w-md w-full p-6 sm:p-8 shadow-xl text-center">
        <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>

        <h3 id="cancel-modal-title" className="text-lg font-bold text-gray-900 mb-2">
          {t('checkout.cancelConfirmTitle')}
        </h3>

        <p className="text-sm text-gray-600 mb-4">
          {t('checkout.cancelConfirmDesc')}
        </p>

        <p className="font-mono text-xs font-semibold text-gray-500 bg-gray-50 py-1.5 px-3 rounded-lg mb-6 inline-block">
          {orderNumber}
        </p>

        {error && (
          <div role="alert" className="p-3 mb-4 rounded-lg bg-red-50 text-red-700 text-xs">
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50 font-medium text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-gray-200"
          >
            {t('checkout.keepOrderButton')}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-xl bg-red-600 hover:bg-red-700 text-white font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>{t('checkout.cancelling')}</span>
              </>
            ) : (
              <span>{t('checkout.cancelConfirmButton')}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
