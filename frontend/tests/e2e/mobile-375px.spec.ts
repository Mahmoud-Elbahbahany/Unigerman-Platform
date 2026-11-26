import { test, expect } from '@playwright/test';

test.describe('Mobile Viewport & RTL Mirroring Audit (NFR-002, Principle VI)', () => {
  test.use({ viewport: { width: 375, height: 667 } }); // iPhone SE viewport

  test('English view has 0px horizontal overflow at 375px', async ({ page }) => {
    await page.goto('/en');
    await page.waitForLoadState('networkidle');

    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });

    expect(hasHorizontalOverflow).toBe(false);
  });

  test('Arabic RTL view has 0px horizontal overflow and mirrors layout', async ({ page }) => {
    await page.goto('/ar');
    await page.waitForLoadState('networkidle');

    // Verify document direction
    const dir = await page.getAttribute('html', 'dir');
    const lang = await page.getAttribute('html', 'lang');
    expect(dir).toBe('rtl');
    expect(lang).toBe('ar');

    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });

    expect(hasHorizontalOverflow).toBe(false);
  });

  test('touch targets for interactive controls meet or exceed 44 CSS pixels', async ({ page }) => {
    await page.goto('/en');

    // Language switcher touch target
    const switcher = page.locator('button[aria-label^="Switch language"]');
    const box = await switcher.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
  });
});
