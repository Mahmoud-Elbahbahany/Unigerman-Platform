/**
 * TypeScript interfaces for Paymob Payment Gateway, Intention and Retry Operations.
 *
 * Citing specs/008-paymob-celery-worker/contracts/payment-api.yaml
 */

export interface PaymentIntentionResponse {
  orderNumber: string;
  paymentUrl: string;
  totalAmountEgp: string;
  guestOrderToken?: string | null;
}

export interface PaymentRetryResponse {
  orderNumber: string;
  paymentUrl: string;
  totalAmountEgp: string;
}

export type PaymentMethodRail = 'CARD' | 'MEEZA' | 'WALLET' | 'FAWRY';

export interface PaymentStatusUpdate {
  orderNumber: string;
  status: 'Pending_Payment' | 'Paid' | 'Failed' | 'Expired';
  transactionId?: string;
}
