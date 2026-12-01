import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, AlertCircle } from 'lucide-react';
import { useCart } from '../../store/cartStore';
import { useAuth } from '../../context/AuthContext';
import { authApi } from '../../services/authApi';
import { orderService } from '../../services/orderService';
import {
  CheckoutFormValues,
  CheckoutFormErrors,
  CheckoutRequest,
  CheckoutResponse,
} from '../../types/checkout';
import { step1ContactSchema, step2BillingSchema } from '../../schemas/checkoutSchema';
import { ContactStep } from './ContactStep';
import { BillingStep } from './BillingStep';
import { ApiError } from '../../api/client';

interface CheckoutWizardProps {
  onSuccess: (response: CheckoutResponse) => void;
}

export const CheckoutWizard: React.FC<CheckoutWizardProps> = ({ onSuccess }) => {
  const { t, i18n } = useTranslation();
  const { items, clearCart } = useCart();
  const { user } = useAuth();
  const [step, setStep] = useState<1 | 2>(1);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Controlled form state
  const [values, setValues] = useState<CheckoutFormValues>({
    firstName: '',
    lastName: '',
    email: user?.email || '',
    phone: user?.phone || '',
    billingAddress: '',
    billingCountry: 'Egypt',
    termsAgreed: false,
  });

  const [errors, setErrors] = useState<CheckoutFormErrors>({});

  // Pre-fetch CSRF token on wizard mount
  useEffect(() => {
    authApi.getCsrfCookie().catch(() => {
      // Non-blocking fallback; request will attempt standard CSRF header
    });
  }, []);

  // Prefill when student user loads asynchronously (T029)
  useEffect(() => {
    if (user) {
      setValues((prev) => ({
        ...prev,
        email: prev.email || user.email || '',
        phone: prev.phone || user.phone || '',
      }));
    }
  }, [user]);

  const handleChange = (field: keyof CheckoutFormValues, value: any) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    // Clear field error on change
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleNextStep = () => {
    setApiError(null);
    const result = step1ContactSchema.safeParse({
      firstName: values.firstName,
      lastName: values.lastName,
      email: values.email,
      phone: values.phone,
    });

    if (!result.success) {
      const fieldErrors: CheckoutFormErrors = {};
      for (const issue of result.error.issues) {
        const fieldName = issue.path[0] as keyof CheckoutFormValues;
        if (!fieldErrors[fieldName]) {
          fieldErrors[fieldName] = issue.message;
        }
      }
      setErrors((prev) => ({ ...prev, ...fieldErrors }));
      return;
    }

    setErrors((prev) => ({
      ...prev,
      firstName: undefined,
      lastName: undefined,
      email: undefined,
      phone: undefined,
    }));
    setStep(2);
  };

  const handlePrevStep = () => {
    setApiError(null);
    setStep(1);
  };

  const handleSubmit = async () => {
    setApiError(null);

    // Validate step 2
    const result = step2BillingSchema.safeParse({
      billingAddress: values.billingAddress,
      billingCountry: values.billingCountry,
      termsAgreed: values.termsAgreed,
    });

    if (!result.success) {
      const fieldErrors: CheckoutFormErrors = {};
      for (const issue of result.error.issues) {
        const fieldName = issue.path[0] as keyof CheckoutFormValues;
        if (!fieldErrors[fieldName]) {
          fieldErrors[fieldName] = issue.message;
        }
      }
      setErrors((prev) => ({ ...prev, ...fieldErrors }));
      return;
    }

    if (items.length === 0) {
      setApiError(t('validation.cart_empty_checkout') || 'Cart cannot be empty.');
      return;
    }

    const payload: CheckoutRequest = {
      customerFirstName: values.firstName.trim(),
      customerLastName: values.lastName.trim(),
      customerEmail: values.email.trim(),
      customerPhone: values.phone.trim(),
      billingAddress: values.billingAddress.trim(),
      billingCountry: 'Egypt',
      termsAgreed: true,
      locale: i18n.language?.startsWith('ar') ? 'ar' : 'en',
      items: items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
    };

    setIsSubmitting(true);
    try {
      const response = await orderService.processCheckout(payload);
      if (response.guestOrderToken && response.orderNumber) {
        sessionStorage.setItem(`guest_order_token:${response.orderNumber}`, response.guestOrderToken);
      }
      // Immediately clear client cart upon successful order creation (CMP-001, SC-001)
      clearCart();
      onSuccess(response);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.data && typeof err.data === 'object') {
        const errorData = err.data as { error?: string; details?: Record<string, string[]> };
        if (errorData.error) {
          setApiError(errorData.error);
        } else if (errorData.details) {
          const firstDetail = Object.values(errorData.details)[0];
          setApiError(Array.isArray(firstDetail) ? firstDetail[0] : String(firstDetail));
        } else {
          setApiError(err.message || 'An error occurred during checkout.');
        }
      } else if (err instanceof Error) {
        setApiError(err.message);
      } else {
        setApiError('Failed to place order. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8">
      {/* Step Indicator Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between max-w-sm mx-auto">
          {/* Step 1 Pill */}
          <div className="flex flex-col items-center gap-1.5 flex-1">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm transition-colors ${
                step > 1
                  ? 'bg-emerald-600 text-white'
                  : 'bg-primary-600 text-white shadow-sm'
              }`}
            >
              {step > 1 ? <Check className="w-4 h-4" aria-hidden="true" /> : '1'}
            </div>
            <span
              className={`text-xs font-semibold ${
                step === 1 ? 'text-primary-700' : 'text-gray-500'
              }`}
            >
              {t('checkout.step1Title')}
            </span>
          </div>

          {/* Connector Line */}
          <div
            className={`h-0.5 w-12 sm:w-20 mb-5 transition-colors ${
              step > 1 ? 'bg-emerald-600' : 'bg-gray-200'
            }`}
          />

          {/* Step 2 Pill */}
          <div className="flex flex-col items-center gap-1.5 flex-1">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm transition-colors ${
                step === 2
                  ? 'bg-primary-600 text-white shadow-sm'
                  : 'bg-gray-100 text-gray-500'
              }`}
            >
              2
            </div>
            <span
              className={`text-xs font-semibold ${
                step === 2 ? 'text-primary-700' : 'text-gray-500'
              }`}
            >
              {t('checkout.step2Title')}
            </span>
          </div>
        </div>
      </div>

      {/* Global API Error Alert */}
      {apiError && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{apiError}</span>
        </div>
      )}

      {/* Wizard Step Content */}
      <div>
        {step === 1 && (
          <ContactStep
            values={values}
            errors={errors}
            onChange={handleChange}
            onNext={handleNextStep}
          />
        )}

        {step === 2 && (
          <BillingStep
            values={values}
            errors={errors}
            onChange={handleChange}
            onPrev={handlePrevStep}
            onSubmit={handleSubmit}
            isSubmitting={isSubmitting}
          />
        )}
      </div>
    </div>
  );
};
