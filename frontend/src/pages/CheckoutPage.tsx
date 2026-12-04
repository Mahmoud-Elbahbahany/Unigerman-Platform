import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCart } from '../store/cartStore';
import { useAuth } from '../context/AuthContext';
import { EmptyCartView } from '../components/cart/EmptyCartView';
import { CheckoutSummary } from '../components/cart/CheckoutSummary';
import { CheckoutWizard } from '../components/checkout/CheckoutWizard';
import { OrderConfirmationView } from '../components/checkout/OrderConfirmationView';
import { OrderCancelModal } from '../components/checkout/OrderCancelModal';
import { CheckoutResponse } from '../types/checkout';
import { orderService } from '../services/orderService';

export const CheckoutPage: React.FC = () => {
  const { t } = useTranslation();
  const { isEmpty } = useCart();
  const { user, isAuthenticated } = useAuth();

  const [createdOrder, setCreatedOrder] = useState<CheckoutResponse | null>(null);
  const [orderToCancel, setOrderToCancel] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // If order was just placed, render OrderConfirmationView
  if (createdOrder) {
    // Per spec.md FR-007.11 and tasks.md T026, self-service cancellation is strictly restricted to authenticated students
    const isSelfServicePermitted = Boolean(isAuthenticated && user?.email);

    const handleConfirmCancel = async () => {
      if (!orderToCancel) return;
      setIsCancelling(true);
      setCancelError(null);
      try {
        await orderService.cancelOrder(orderToCancel);
        setCreatedOrder(null);
        setOrderToCancel(null);
      } catch (err: unknown) {
        setCancelError(err instanceof Error ? err.message : 'Failed to cancel order.');
      } finally {
        setIsCancelling(false);
      }
    };

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <OrderConfirmationView
          order={createdOrder}
          canCancel={isSelfServicePermitted}
          onCancelRequest={(num) => setOrderToCancel(num)}
        />

        {orderToCancel && (
          <OrderCancelModal
            isOpen={Boolean(orderToCancel)}
            orderNumber={orderToCancel}
            onClose={() => setOrderToCancel(null)}
            onConfirm={handleConfirmCancel}
            isLoading={isCancelling}
            error={cancelError}
          />
        )}
      </div>
    );
  }

  // If cart is empty and no order placed, render EmptyCartView
  if (isEmpty) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h1 className="sr-only">{t('checkout.orderSummary')}</h1>
        <EmptyCartView />
      </div>
    );
  }

  // Active checkout flow with wizard and review summary
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-8">
        {t('checkout.orderSummary')}
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Two-Step Checkout Wizard */}
        <div className="lg:col-span-7">
          <CheckoutWizard onSuccess={(res) => setCreatedOrder(res)} />
        </div>

        {/* Right Column: Interactive Order Review Summary */}
        <div className="lg:col-span-5">
          <CheckoutSummary />
        </div>
      </div>
    </div>
  );
};
