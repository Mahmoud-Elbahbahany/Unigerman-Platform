import { z } from 'zod';

export const inquirySchema = z.object({
  institution: z.string().trim().min(2, 'inquiry.errors.institutionRequired').max(120),
  role: z.string().trim().min(2, 'inquiry.errors.roleRequired').max(80),
  audience: z.enum(['schools', 'universities']),
  intent: z.string().trim().min(10, 'inquiry.errors.intentRequired').max(1000),
  locale: z.enum(['en', 'ar']),
});

export type InquiryFormData = z.infer<typeof inquirySchema>;
