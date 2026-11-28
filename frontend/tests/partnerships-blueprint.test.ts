import { describe, expect, it } from 'vitest';
import { getBlueprint } from '../src/features/partnerships/blueprint';

describe('blueprint', () => {
  it('has eight ordered bilingual steps with guidance windows', () => {
    for (const locale of ['en', 'ar'] as const) {
      const steps = getBlueprint(locale);
      expect(steps.map((step) => step.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
      for (const step of steps) {
        expect(step.title.trim().length).toBeGreaterThan(0);
        expect(step.summary.trim().length).toBeGreaterThan(0);
        expect(step.milestone.trim().length).toBeGreaterThan(0);
        expect(step.deliverables.trim().length).toBeGreaterThan(0);
        expect(step.planningWindow.trim().length).toBeGreaterThan(0);
        expect(step.expanded).toBe(false);
      }
    }
  });
});
