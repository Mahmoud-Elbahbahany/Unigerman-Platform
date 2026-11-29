import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const LOCKED = {
  dependencies: [
    '@fontsource/almarai',
    '@fontsource/cairo',
    '@fontsource/inter',
    '@hookform/resolvers',
    '@sentry/react',
    '@tanstack/react-query',
    'clsx',
    'framer-motion',
    'i18next',
    'lucide-react',
    'react',
    'react-dom',
    'react-hook-form',
    'react-i18next',
    'react-router-dom',
    'tailwind-merge',
    'zod',
  ],
};

describe('package.json dependency lock', () => {
  it('does not add or remove runtime dependencies', () => {
    const pkg = JSON.parse(readFileSync(resolve(__dirname, '../../package.json'), 'utf8'));
    expect(Object.keys(pkg.dependencies).sort()).toEqual([...LOCKED.dependencies].sort());
    expect(pkg.dependencies['framer-motion']).toBeDefined();
  });
});
