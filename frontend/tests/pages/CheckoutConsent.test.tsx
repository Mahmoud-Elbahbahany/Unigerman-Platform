import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BillingStep } from '../../src/components/checkout/BillingStep';
import '../../src/i18n';

describe('checkout consent', () => {
  it('starts with Law 181 consent unchecked', () => {
    render(
      <BillingStep
        values={{
          firstName: 'Ada',
          lastName: 'Lovelace',
          email: 'ada@example.com',
          phone: '+201012345678',
          billingAddress: '12 Road New Cairo',
          billingCountry: 'Egypt',
          termsAgreed: false,
        }}
        errors={{}}
        onChange={() => undefined}
        onPrev={() => undefined}
        onSubmit={() => undefined}
        isSubmitting={false}
      />
    );
    const box = screen.getByRole('checkbox');
    expect(box).not.toBeChecked();
  });
});
