import { describe, expect, it } from 'vitest';
import { resolveFragment } from '../src/features/services/sections';

describe('service fragments', () => {
  it('resolves the three sectors and treats unknown hashes as the top', () => {
    expect(resolveFragment('#cars')).toBe('cars');
    expect(resolveFragment('#agriculture')).toBe('agriculture');
    expect(resolveFragment('#events')).toBe('events');
    expect(resolveFragment('#missing')).toBeNull();
    expect(resolveFragment('')).toBeNull();
  });
});
