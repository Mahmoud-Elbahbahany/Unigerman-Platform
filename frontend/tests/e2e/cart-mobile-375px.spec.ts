import { test, expect } from '@playwright/test';

test.describe('Cart Mobile Viewport & RTL Overflow Audit (US4, FR-016, NFR-002, Principle VI)', () => {
  test.use({ viewport: { width: 375, height: 667 } }); // iPhone SE viewport

  test.beforeEach(async ({ page }) => {
    // Clear localStorage to start with clean session state
    await page.addInitScript(() => {
      window.localStorage.clear();
    });
  });

  test('English Cart Drawer has 0px horizontal overflow at 375px', async ({ page }) => {
    await page.goto('/en');
    await page.waitForLoadState('networkidle');

    // Click cart button in header to open drawer
    const cartButton = page.locator('button[aria-label="Shopping Cart"]');
    await expect(cartButton).toBeVisible();
    await cartButton.click();

    // Verify drawer dialog is open
    const drawerDialog = page.locator('div[role="dialog"][aria-modal="true"]');
    await expect(drawerDialog).toBeVisible();

    // Check for 0px horizontal overflow
    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(hasHorizontalOverflow).toBe(false);

    // Verify close button touch target >= 44px
    const closeBtn = page.locator('button[aria-label="Close cart"]');
    const box = await closeBtn.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  });

  test('Arabic RTL Cart Drawer mirrors layout and has 0px horizontal overflow at 375px', async ({ page }) => {
    await page.goto('/ar');
    await page.waitForLoadState('networkidle');

    // Verify document direction
    const dir = await page.getAttribute('html', 'dir');
    expect(dir).toBe('rtl');

    // Click cart button in header
    const cartButton = page.locator('button[aria-label="سلة المشتريات"]');
    await expect(cartButton).toBeVisible();
    await cartButton.click();

    const drawerDialog = page.locator('div[role="dialog"][aria-modal="true"]');
    await expect(drawerDialog).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(hasHorizontalOverflow).toBe(false);
  });

  test('Checkout Page (/create-order) has 0px horizontal overflow at 375px in English and Arabic', async ({ page }) => {
    // English checkout
    await page.goto('/en/create-order');
    await page.waitForLoadState('networkidle');

    let hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(hasHorizontalOverflow).toBe(false);

    // Arabic checkout
    await page.goto('/ar/create-order');
    await page.waitForLoadState('networkidle');

    hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(hasHorizontalOverflow).toBe(false);
  });
});
