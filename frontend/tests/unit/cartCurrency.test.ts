import { describe, it, expect } from 'vitest';
import {
  egpToPiasters,
  piastersToEgp,
  computeLineTotalEgp,
  computeCartSubtotalEgp,
} from '../../src/utils/currency';
import { CartItem } from '../../src/types/cart';

describe('Exact Piaster Integer Currency Arithmetic (Constitution Principle I)', () => {
  describe('egpToPiasters', () => {
    it('converts decimal string amounts into exact integer piasters without floating-point errors', () => {
      expect(egpToPiasters('0.00')).toBe(0);
      expect(egpToPiasters('1500.00')).toBe(150000);
      expect(egpToPiasters('450.50')).toBe(45050);
      expect(egpToPiasters('0.99')).toBe(99);
      expect(egpToPiasters('32800.75')).toBe(3280075);
    });

    it('handles integers without decimal dot gracefully', () => {
      expect(egpToPiasters('500')).toBe(50000);
    });

    it('handles 1 decimal digit gracefully', () => {
      expect(egpToPiasters('500.5')).toBe(50050);
    });

    it('returns 0 for invalid or empty inputs', () => {
      expect(egpToPiasters('')).toBe(0);
      expect(egpToPiasters('invalid')).toBe(0);
      expect(egpToPiasters(null as unknown as string)).toBe(0);
    });
  });

  describe('piastersToEgp', () => {
    it('converts integer piasters back into exact 2-decimal string format', () => {
      expect(piastersToEgp(0)).toBe('0.00');
      expect(piastersToEgp(150000)).toBe('1500.00');
      expect(piastersToEgp(45050)).toBe('450.50');
      expect(piastersToEgp(99)).toBe('0.99');
      expect(piastersToEgp(5)).toBe('0.05');
      expect(piastersToEgp(3280075)).toBe('32800.75');
    });

    it('clamps negative piasters to 0.00', () => {
      expect(piastersToEgp(-500)).toBe('0.00');
    });
  });

  describe('computeLineTotalEgp', () => {
    it('calculates exact line total without floating-point drift', () => {
      // 0.1 + 0.2 floating point trap test:
      expect(computeLineTotalEgp('0.10', 3)).toBe('0.30');
      expect(computeLineTotalEgp('1500.00', 1)).toBe('1500.00');
      expect(computeLineTotalEgp('1500.00', 3)).toBe('4500.00');
      expect(computeLineTotalEgp('32800.00', 10)).toBe('328000.00');
    });

    it('returns 0.00 when quantity is 0 or price is invalid', () => {
      expect(computeLineTotalEgp('1500.00', 0)).toBe('0.00');
      expect(computeLineTotalEgp('invalid', 2)).toBe('0.00');
    });
  });

  describe('computeCartSubtotalEgp', () => {
    it('sums multiple cart items with 100% exact precision', () => {
      const items: CartItem[] = [
        {
          productId: 'prod-1',
          slug: 'course-1',
          titleEn: 'Course 1',
          titleAr: 'دورة 1',
          unitPriceEgp: '1500.00',
          quantity: 2, // 3000.00
        },
        {
          productId: 'prod-2',
          slug: 'course-2',
          titleEn: 'Course 2',
          titleAr: 'دورة 2',
          unitPriceEgp: '450.50',
          quantity: 3, // 1351.50
        },
        {
          productId: 'prod-3',
          slug: 'course-3',
          titleEn: 'Course 3',
          titleAr: 'دورة 3',
          unitPriceEgp: '99.99',
          quantity: 1, // 99.99
        },
      ];

      // 3000.00 + 1351.50 + 99.99 = 4451.49
      expect(computeCartSubtotalEgp(items)).toBe('4451.49');
    });

    it('returns 0.00 for empty cart items', () => {
      expect(computeCartSubtotalEgp([])).toBe('0.00');
    });
  });
});
