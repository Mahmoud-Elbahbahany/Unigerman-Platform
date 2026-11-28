import { describe, it, expect } from "vitest";
import {
  step1ContactSchema,
  step2BillingSchema,
  checkoutPayloadSchema,
} from "../../src/schemas/checkoutSchema";

describe("Checkout Validation Schemas (Zod)", () => {
  describe("step1ContactSchema", () => {
    it("accepts valid Latin names and Arabic names", () => {
      const validLatin = {
        firstName: "Karim",
        lastName: "Al-Mansoor",
        email: "karim@example.com",
        phone: "01012345678",
      };
      expect(step1ContactSchema.safeParse(validLatin).success).toBe(true);

      const validArabic = {
        firstName: "كريم",
        lastName: "عبد المنصور",
        email: "karim.ar@example.com",
        phone: "+201123456789",
      };
      expect(step1ContactSchema.safeParse(validArabic).success).toBe(true);

      const apostropheName = {
        firstName: "Sarah",
        lastName: "O'Connor",
        email: "sarah@example.com",
        phone: "+201234567890",
      };
      expect(step1ContactSchema.safeParse(apostropheName).success).toBe(true);
    });

    it("rejects names with numbers or symbols", () => {
      const invalid = {
        firstName: "Karim123",
        lastName: "Hassan",
        email: "karim@example.com",
        phone: "01012345678",
      };
      expect(step1ContactSchema.safeParse(invalid).success).toBe(false);
    });

    it("rejects names shorter than 2 chars or longer than 50 chars", () => {
      const tooShort = {
        firstName: "K",
        lastName: "Hassan",
        email: "karim@example.com",
        phone: "01012345678",
      };
      expect(step1ContactSchema.safeParse(tooShort).success).toBe(false);

      const tooLong = {
        firstName: "A".repeat(51),
        lastName: "Hassan",
        email: "karim@example.com",
        phone: "01012345678",
      };
      expect(step1ContactSchema.safeParse(tooLong).success).toBe(false);
    });

    it("accepts valid Egyptian mobile numbers (+20 or 01)", () => {
      const validNumbers = [
        "01012345678",
        "01123456789",
        "01234567890",
        "01545678901",
        "+201012345678",
        "+201123456789",
        "+201234567890",
        "+201545678901",
      ];
      validNumbers.forEach((num) => {
        const payload = {
          firstName: "Ahmed",
          lastName: "Ali",
          email: "ahmed@example.com",
          phone: num,
        };
        expect(step1ContactSchema.safeParse(payload).success).toBe(true);
      });
    });

    it("rejects invalid Egyptian phone numbers", () => {
      const invalidNumbers = [
        "01312345678", // 013 is not mobile
        "01412345678", // 014 does not exist
        "+1234567890", // US number
        "0101234567",  // too short (10 digits)
        "010123456789", // too long (12 digits)
        "abcdefghijk",
      ];
      invalidNumbers.forEach((num) => {
        const payload = {
          firstName: "Ahmed",
          lastName: "Ali",
          email: "ahmed@example.com",
          phone: num,
        };
        expect(step1ContactSchema.safeParse(payload).success).toBe(false);
      });
    });

    it("rejects invalid email formats", () => {
      const invalid = {
        firstName: "Ahmed",
        lastName: "Ali",
        email: "not-an-email",
        phone: "01012345678",
      };
      expect(step1ContactSchema.safeParse(invalid).success).toBe(false);
    });
  });

  describe("step2BillingSchema", () => {
    it("accepts valid address, Egypt country, and affirmative consent true", () => {
      const valid = {
        billingAddress: "123 El-Tahrir Square, Downtown, Cairo",
        billingCountry: "Egypt",
        termsAgreed: true,
      };
      expect(step2BillingSchema.safeParse(valid).success).toBe(true);
    });

    it("rejects billing address under 10 characters", () => {
      const tooShort = {
        billingAddress: "Cairo",
        billingCountry: "Egypt",
        termsAgreed: true,
      };
      expect(step2BillingSchema.safeParse(tooShort).success).toBe(false);
    });

    it("rejects country other than Egypt", () => {
      const foreignCountry = {
        billingAddress: "123 El-Tahrir Square, Downtown, Cairo",
        billingCountry: "Germany",
        termsAgreed: true,
      };
      expect(step2BillingSchema.safeParse(foreignCountry).success).toBe(false);
    });

    it("rejects when termsAgreed is false", () => {
      const noConsent = {
        billingAddress: "123 El-Tahrir Square, Downtown, Cairo",
        billingCountry: "Egypt",
        termsAgreed: false,
      };
      expect(step2BillingSchema.safeParse(noConsent).success).toBe(false);
    });
  });

  describe("checkoutPayloadSchema", () => {
    const validBase = {
      firstName: "Karim",
      lastName: "Hassan",
      email: "karim@example.com",
      phone: "01012345678",
      billingAddress: "123 El-Tahrir Square, Downtown, Cairo",
      billingCountry: "Egypt",
      termsAgreed: true,
    };

    it("accepts valid checkout payload with cart items", () => {
      const payload = {
        ...validBase,
        items: [
          {
            productId: "a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d",
            quantity: 2,
          },
        ],
      };
      const result = checkoutPayloadSchema.safeParse(payload);
      expect(result.success).toBe(true);
    });

    it("rejects empty items array", () => {
      const payload = {
        ...validBase,
        items: [],
      };
      expect(checkoutPayloadSchema.safeParse(payload).success).toBe(false);
    });

    it("rejects item quantity < 1 or > 10", () => {
      const zeroQty = {
        ...validBase,
        items: [{ productId: "a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d", quantity: 0 }],
      };
      expect(checkoutPayloadSchema.safeParse(zeroQty).success).toBe(false);

      const elevenQty = {
        ...validBase,
        items: [{ productId: "a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d", quantity: 11 }],
      };
      expect(checkoutPayloadSchema.safeParse(elevenQty).success).toBe(false);
    });

    it("rejects non-UUID product IDs", () => {
      const invalidUuid = {
        ...validBase,
        items: [{ productId: "not-a-uuid", quantity: 1 }],
      };
      expect(checkoutPayloadSchema.safeParse(invalidUuid).success).toBe(false);
    });
  });
});
