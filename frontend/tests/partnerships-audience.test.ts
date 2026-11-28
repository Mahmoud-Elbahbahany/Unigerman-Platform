import { describe, expect, it } from 'vitest';
import { INITIAL_AUDIENCE, partnershipsPath, switchAudience } from '../src/features/partnerships/audiences';

describe('partnerships audience', () => {
  it('opens on universities and keeps the partnerships address', () => {
    expect(INITIAL_AUDIENCE).toBe('universities');
    const path = partnershipsPath('en');
    expect(switchAudience('universities', 'schools')).toBe('schools');
    expect(partnershipsPath('en')).toBe(path);
    expect(partnershipsPath('ar')).toBe('/ar/partnerships');
  });

  it('switches audience in under 20ms', () => {
    const start = performance.now();
    let current: 'universities' | 'schools' = 'universities';
    for (let i = 0; i < 1001; i += 1) {
      current = switchAudience(current, current === 'universities' ? 'schools' : 'universities');
    }
    expect(performance.now() - start).toBeLessThan(20);
    expect(current).toBe('schools');
  });
});
