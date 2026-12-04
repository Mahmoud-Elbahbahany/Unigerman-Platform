import { z } from 'zod';

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'validation.nameMin').max(120, 'validation.nameMax'),
  email: z.string().trim().email('validation.emailInvalid'),
  phone: z.string().trim().regex(/^(?:\+20|0)?1[0125]\d{8}$/, 'validation.egyptPhoneInvalid'),
  branchId: z.enum(['new-cairo', 'maadi']),
  serviceInterest: z.string().trim().min(1, 'validation.serviceInterestRequired'),
  message: z.string().trim().min(20, 'validation.messageMin').max(2000, 'validation.messageMax'),
  companyWebsite: z.string().optional(),
});

export type ContactFormData = z.infer<typeof contactSchema>;
