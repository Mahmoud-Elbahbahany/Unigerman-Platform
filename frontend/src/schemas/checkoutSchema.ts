/**
 * Checkout validation schemas using Zod.
 *
 * Citing:
 * - specs/007-checkout-order-engine/data-model.md §4.2
 * - specs/007-checkout-order-engine/plan.md §Task 4
 */

import { z } from "zod";

export const egyptianPhoneRegex = /^(?:\+20|0)?1[0125]\d{8}$/;
export const nameRegex = /^[\p{L}\s'-]{2,50}$/u;

export const step1ContactSchema = z.object({
  firstName: z
    .string()
    .trim()
    .regex(nameRegex, "Invalid first name format (2-50 characters, letters only)"),
  lastName: z
    .string()
    .trim()
    .regex(nameRegex, "Invalid last name format (2-50 characters, letters only)"),
  email: z.string().trim().email("Invalid email format"),
  phone: z
    .string()
    .trim()
    .regex(egyptianPhoneRegex, "Invalid Egyptian mobile number (+201xxxxxxxxx or 01xxxxxxxxx)"),
});

export const step2BillingSchema = z.object({
  billingAddress: z
    .string()
    .trim()
    .min(10, "Address must be at least 10 characters"),
  billingCountry: z.literal("Egypt", {
    message: "Only Egypt is supported in billing country",
  }),
  termsAgreed: z.literal(true, {
    message: "You must affirmatively agree to the terms and refund policy",
  }),
});

export const checkoutPayloadSchema = step1ContactSchema.merge(step2BillingSchema).extend({
  items: z
    .array(
      z.object({
        productId: z.string().uuid("Invalid product ID"),
        quantity: z
          .number()
          .int("Quantity must be an integer")
          .min(1, "Quantity must be at least 1")
          .max(10, "Quantity cannot exceed 10"),
      })
    )
    .min(1, "Cart cannot be empty"),
});

export type Step1ContactFormValues = z.infer<typeof step1ContactSchema>;
export type Step2BillingFormValues = z.infer<typeof step2BillingSchema>;
export type CheckoutPayloadValues = z.infer<typeof checkoutPayloadSchema>;
