import { describe, expect, it } from 'vitest';
import { contactSchema } from '../../src/schemas/contactSchema';

const valid = {
  name: 'Mona Adel',
  email: 'mona@example.com',
  phone: '01012345678',
  branchId: 'maadi' as const,
  serviceInterest: 'language',
  message: 'We want an in-person consultation this month.',
};

describe('contactSchema', () => {
  it('accepts an Egyptian mobile with a +20 prefix', () => {
    expect(contactSchema.safeParse({ ...valid, phone: '+201012345678' }).success).toBe(true);
  });

  it('rejects a short message and a non-Egyptian phone', () => {
    expect(contactSchema.safeParse({ ...valid, message: 'too short' }).success).toBe(false);
    expect(contactSchema.safeParse({ ...valid, phone: '12345' }).success).toBe(false);
  });
});
