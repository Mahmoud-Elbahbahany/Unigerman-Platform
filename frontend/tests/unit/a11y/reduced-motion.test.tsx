import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Card3D } from '../../../src/components/common/Card3D';

describe('reduced motion', () => {
  it('renders the tilt card without throwing', () => {
    const view = render(<Card3D><p>Card</p></Card3D>);
    expect(view.getByText('Card')).toBeInTheDocument();
  });
});
