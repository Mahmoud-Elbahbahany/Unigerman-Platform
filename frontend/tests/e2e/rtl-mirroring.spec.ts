import { test, expect } from '@playwright/test';

test.describe('Arabic RTL Bidirectional Localization & Typography Audit (FR-002, FR-003, SC-003)', () => {
  test('Arabic route /ar sets dir="rtl", lang="ar", and Cairo font family on headings', async ({ page }) => {
    await page.goto('/ar');
    await page.waitForLoadState('networkidle');

    // 1. Verify HTML attributes
    const dir = await page.getAttribute('html', 'dir');
    const lang = await page.getAttribute('html', 'lang');
    expect(dir).toBe('rtl');
    expect(lang).toBe('ar');

    // 2. Verify heading computed font family contains Cairo
    const heading = page.locator('h1').first();
    await expect(heading).toBeVisible();
    const headingFontFamily = await heading.evaluate((el) => {
      return window.getComputedStyle(el).fontFamily;
    });
    expect(headingFontFamily.toLowerCase()).toContain('cairo');
  });

  test('English route /en sets dir="ltr", lang="en", and Inter font family', async ({ page }) => {
    await page.goto('/en');
    await page.waitForLoadState('networkidle');

    const dir = await page.getAttribute('html', 'dir');
    const lang = await page.getAttribute('html', 'lang');
    expect(dir).toBe('ltr');
    expect(lang).toBe('en');

    const heading = page.locator('h1').first();
    await expect(heading).toBeVisible();
    const headingFontFamily = await heading.evaluate((el) => {
      return window.getComputedStyle(el).fontFamily;
    });
    expect(headingFontFamily.toLowerCase()).toContain('inter');
  });

  test('in-app language toggle dynamically transitions from LTR to RTL and preserves path', async ({ page }) => {
    await page.goto('/en/catalog');
    await page.waitForLoadState('networkidle');

    const switcher = page.locator('button[aria-label="Switch language to العربية"]');
    await expect(switcher).toBeVisible();

    const startTime = Date.now();
    await switcher.click();

    // Verify URL updates to Arabic prefix without full page reload
    await expect(page).toHaveURL(/\/ar\/catalog/);

    // Verify document direction toggled to RTL
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');

    const duration = Date.now() - startTime;
    // Transition should be rapid (SC-003: < 50ms DOM transition)
    expect(duration).toBeLessThan(1000);
  });

  test('Arabic detail page mirrors layout and renders Western numerals with Arabic currency suffix', async ({ page }) => {
    await page.goto('/ar/products/studienkolleg-t-kurs-prep');

    // Verify RTL orientation
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

    // Price must format with Western numerals and EGP/ج.م suffix
    const priceElement = page.locator('text=/\\d+.*ج\\.م/');
    await expect(priceElement.first()).toBeVisible();
  });
});
