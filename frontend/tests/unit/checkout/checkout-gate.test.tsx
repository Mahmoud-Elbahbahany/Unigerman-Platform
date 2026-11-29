import { describe, expect, it } from 'vitest';
import { egyptianPhoneRegex, step2BillingSchema } from '../../../src/schemas/checkoutSchema';

describe('checkout gate', () => {
  it('rejects consent until it is checked and accepts an Egyptian mobile', () => {
    expect(step2BillingSchema.safeParse({
      billingAddress: '12 Nile Street',
      billingCountry: 'Egypt',
      termsAgreed: false,
    }).success).toBe(false);
    expect(egyptianPhoneRegex.test('+201012345678')).toBe(true);
    expect(egyptianPhoneRegex.test('+201312345678')).toBe(false);
  });
});
