export interface PartnershipInquiry {
  kind: 'institutional-partnership';
  institution: string;
  role: string;
  audience: 'schools' | 'universities';
  intent: string;
  locale: 'en' | 'ar';
}

import { inquirySchema } from '../../schemas/inquirySchema';

export interface InquiryResult {
  ok: boolean;
  retryable: boolean;
}

export function createInquiry(
  fields: Omit<PartnershipInquiry, 'kind'>,
): PartnershipInquiry | null {
  const parsed = inquirySchema.safeParse(fields);
  if (!parsed.success) return null;
  return { kind: 'institutional-partnership', ...parsed.data };
}

export async function submitInquiry(payload: PartnershipInquiry): Promise<InquiryResult> {
  try {
    const { apiClient } = await import('../../api/client');
    await apiClient('/leads/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return { ok: true, retryable: false };
  } catch {
    return { ok: false, retryable: true };
  }
}
