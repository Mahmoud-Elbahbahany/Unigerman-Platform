/**
 * Orders and Checkout API service.
 *
 * Citing:
 * - specs/007-checkout-order-engine/contracts/checkout-api.yaml
 * - specs/007-checkout-order-engine/plan.md §Task 4 & Task 6
 */

import { apiClient } from '../api/client';
import {
  CheckoutRequest,
  CheckoutResponse,
  OrderDetailResponse,
  OrderCancelResponse,
} from '../types/checkout';
import { PaymentRetryResponse } from '../types/payment';

export const orderService = {
  /**
   * Submits checkout payload with contact, billing, and cart line items.
   */
  async processCheckout(payload: CheckoutRequest): Promise<CheckoutResponse> {
    return apiClient<CheckoutResponse>('/checkout/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  /**
   * Retrieves order detail by order number. For guests, requires guestOrderToken.
   */
  async getOrderDetail(orderNumber: string, guestToken?: string | null): Promise<OrderDetailResponse> {
    const headers: Record<string, string> = {};
    if (guestToken) {
      headers['X-Guest-Order-Token'] = guestToken;
    }
    return apiClient<OrderDetailResponse>(`/orders/${orderNumber}/`, {
      method: 'GET',
      headers,
    });
  },

  /**
   * Cancels an unpaid (Pending_Payment) order.
   * Restricted to authenticated student owner per spec.md FR-007.11.
   */
  async cancelOrder(orderNumber: string): Promise<OrderCancelResponse> {
    return apiClient<OrderCancelResponse>(`/orders/${orderNumber}/cancel/`, {
      method: 'POST',
    });
  },

  /**
   * Retrieves or refreshes Paymob Unified Checkout URL for pending order.
   * Citing specs/008-paymob-celery-worker/contracts/payment-api.yaml
   */
  async retryPayment(orderNumber: string, guestToken?: string | null): Promise<PaymentRetryResponse> {
    const headers: Record<string, string> = {};
    if (guestToken) {
      headers['X-Guest-Order-Token'] = guestToken;
    }
    return apiClient<PaymentRetryResponse>(`/orders/${orderNumber}/pay/`, {
      method: 'POST',
      headers,
    });
  },
};
