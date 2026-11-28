import { describe, expect, it } from 'vitest';
import { schoolCopy, SCHOOL_TOPICS } from '../src/features/partnerships/schools';
import { createInquiry } from '../src/features/partnerships/submitInquiry';

describe('schools audience', () => {
  it('covers language, training, and pipeline and labels the inquiry as schools', () => {
    expect(SCHOOL_TOPICS).toEqual(['language', 'training', 'pipeline']);
    expect(schoolCopy.en.language).toMatch(/IGCSE/);
    expect(schoolCopy.ar.training.length).toBeGreaterThan(0);
    expect(schoolCopy.en.pipeline.length).toBeGreaterThan(0);
    expect(createInquiry({
      institution: 'School',
      role: 'Principal',
      audience: 'schools',
      intent: 'Pathway for students',
      locale: 'en',
    })?.audience).toBe('schools');
  });
});
