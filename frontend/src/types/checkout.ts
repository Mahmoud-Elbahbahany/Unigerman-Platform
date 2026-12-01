/**
 * TypeScript interfaces for the Two-Step Checkout and Order Engine.
 *
 * Citing contracts/checkout-api.yaml:
 * - CheckoutRequestItem
 * - CheckoutRequest
 * - CheckoutResponse
 * - OrderItemResponse
 * - OrderDetailResponse
 */

export interface CheckoutRequestItem {
  productId: string;
  quantity: number;
}

export interface CheckoutRequest {
  customerFirstName: string;
  customerLastName: string;
  customerEmail: string;
  customerPhone: string;
  billingAddress: string;
  billingCountry: 'Egypt';
  termsAgreed: true;
  locale?: 'en' | 'ar';
  items: CheckoutRequestItem[];
}

export interface CheckoutResponse {
  orderNumber: string;
  paymentUrl: string;
  totalAmountEgp: string;
  guestOrderToken?: string | null;
}

export interface OrderItemResponse {
  id: string;
  productId: string;
  productTitleEn: string;
  productTitleAr: string;
  quantity: number;
  unitPriceEgp: string;
  lineTotalEgp: string;
}

export type OrderStatus = 'Draft' | 'Pending_Payment' | 'Paid' | 'Cancelled' | 'Failed' | 'Expired' | 'Refunded';

export interface OrderDetailResponse {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  totalAmountEgp: string;
  customerFirstName: string;
  customerLastName: string;
  customerEmail: string;
  customerPhone: string;
  billingAddress: string;
  billingCountry: string;
  termsAgreed: boolean;
  createdAt: string;
  paidAt?: string | null;
  items: OrderItemResponse[];
}

export interface OrderCancelResponse {
  orderNumber: string;
  status: 'Cancelled';
  message: string;
}

export interface ApiErrorResponse {
  error: string;
  details?: Record<string, unknown>;
}

export interface Step1ContactFormValues {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

export interface Step2BillingFormValues {
  billingAddress: string;
  billingCountry: 'Egypt';
  termsAgreed: boolean;
}

export interface CheckoutFormValues extends Step1ContactFormValues, Step2BillingFormValues {}

export type CheckoutFormErrors = Partial<Record<keyof CheckoutFormValues, string>>;

