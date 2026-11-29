import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ServicesPage } from '../../../src/pages/ServicesPage';
import '../../../src/i18n';

describe('editorial pages', () => {
  it('renders a study sector target', () => {
    render(
      <MemoryRouter initialEntries={['/en/services']}>
        <Routes>
          <Route path="/:lang/services" element={<ServicesPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(document.getElementById('study')).toBeTruthy();
  });
});
