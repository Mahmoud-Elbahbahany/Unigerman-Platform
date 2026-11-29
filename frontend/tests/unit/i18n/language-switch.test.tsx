import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useLanguage } from '../../../src/hooks/useLanguage';
import '../../../src/i18n';

function Probe() {
  const { switchLanguage } = useLanguage();
  const location = useLocation();
  return (
    <>
      <button onClick={() => switchLanguage('ar')}>switch</button>
      <p>{location.pathname + location.search}</p>
    </>
  );
}

describe('language switch', () => {
  it('keeps the path and query when the language prefix changes', () => {
    render(
      <MemoryRouter initialEntries={['/en/courses?search=visa']}>
        <Routes>
          <Route path="/:lang/*" element={<Probe />} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'switch' }));
    expect(screen.getByText('/ar/courses?search=visa')).toBeInTheDocument();
  });
});
