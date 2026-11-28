import { describe, expect, it, vi } from 'vitest';
import { createInquiry, submitInquiry } from '../src/features/partnerships/submitInquiry';

describe('partnership inquiry', () => {
  it('builds the institutional payload', () => {
    expect(createInquiry({
      institution: ' Cairo University ',
      role: ' Dean ',
      audience: 'universities',
      intent: ' Start a memorandum discussion ',
      locale: 'en',
    })).toEqual({
      kind: 'institutional-partnership',
      institution: 'Cairo University',
      role: 'Dean',
      audience: 'universities',
      intent: 'Start a memorandum discussion',
      locale: 'en',
    });
  });

  it('accepts HTTP 201 and retries on failure without throwing', async () => {
    const okFetch = vi.fn(async () => new Response('{}', { status: 201, headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', okFetch);
    await expect(submitInquiry({
      kind: 'institutional-partnership',
      institution: 'Academy',
      role: 'Dean',
      audience: 'universities',
      intent: 'Talk about a faculty',
      locale: 'ar',
    })).resolves.toEqual({ ok: true, retryable: false });
    expect(okFetch.mock.calls[0][1].credentials).toBe('include');

    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    await expect(submitInquiry({
      kind: 'institutional-partnership',
      institution: 'Academy',
      role: 'Dean',
      audience: 'schools',
      intent: 'Talk about a faculty',
      locale: 'en',
    })).resolves.toEqual({ ok: false, retryable: true });
    vi.unstubAllGlobals();
  });
});
