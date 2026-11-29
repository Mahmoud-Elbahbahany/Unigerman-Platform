import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('auth surfaces', () => {
  it('sends the page and the dialog through the same login call', () => {
    const page = readFileSync(resolve('src/pages/auth/LoginPage.tsx'), 'utf8');
    const dialog = readFileSync(resolve('src/components/auth/LoginModal.tsx'), 'utf8');
    expect(page).toContain('login(parsed.data)');
    expect(dialog).toContain('login(result.data)');
  });
});
