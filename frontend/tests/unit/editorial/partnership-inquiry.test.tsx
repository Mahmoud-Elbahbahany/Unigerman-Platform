import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { InquiryForm } from '../../../src/features/partnerships/InquiryForm';
import '../../../src/i18n';

vi.mock('../../../src/features/partnerships/submitInquiry', async () => {
  const actual = await vi.importActual<typeof import('../../../src/features/partnerships/submitInquiry')>(
    '../../../src/features/partnerships/submitInquiry',
  );
  return { ...actual, submitInquiry: vi.fn(async () => ({ ok: true, retryable: false })) };
});

describe('partnership inquiry', () => {
  it('keeps the form when required fields are too short and confirms a valid submit', async () => {
    const { submitInquiry } = await import('../../../src/features/partnerships/submitInquiry');
    render(<InquiryForm audience="schools" locale="en" />);
    fireEvent.click(screen.getByRole('button'));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    fireEvent.change(screen.getAllByRole('textbox')[0], { target: { value: 'Cairo School' } });
    fireEvent.change(screen.getAllByRole('textbox')[1], { target: { value: 'Dean' } });
    fireEvent.change(screen.getAllByRole('textbox')[2], { target: { value: 'We want a language pathway.' } });
    fireEvent.click(screen.getByRole('button'));
    expect(await screen.findByRole('status')).toBeInTheDocument();
    expect(submitInquiry).toHaveBeenCalled();
  });
});
