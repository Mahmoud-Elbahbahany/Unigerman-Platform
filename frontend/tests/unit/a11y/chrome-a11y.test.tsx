import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ScrollToTop } from '../../../src/components/layout/ScrollToTop';

describe('chrome accessibility', () => {
  it('scrolls a sector hash into view and resets other routes', () => {
    const intoView = vi.fn();
    document.getElementById = vi.fn(() => ({ scrollIntoView: intoView }) as unknown as HTMLElement);
    window.scrollTo = vi.fn();
    const { unmount } = render(
      <MemoryRouter initialEntries={['/en/services#study']}>
        <Routes>
          <Route path="/:lang/services" element={<ScrollToTop />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(intoView).toHaveBeenCalled();
    unmount();
    render(
      <MemoryRouter initialEntries={['/en']}>
        <Routes>
          <Route path="/:lang" element={<ScrollToTop />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  });
});
