import { z } from 'zod';

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().regex(/^(?:\+20|0)?1[0125]\d{8}$/),
  branchId: z.enum(['new-cairo', 'maadi']),
  serviceInterest: z.string().trim().min(1),
  message: z.string().trim().min(20).max(2000),
  companyWebsite: z.string().optional(),
});

export type ContactFormData = z.infer<typeof contactSchema>;
