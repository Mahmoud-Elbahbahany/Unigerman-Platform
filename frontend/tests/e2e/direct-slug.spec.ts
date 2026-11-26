import { test, expect } from '@playwright/test';

test.describe('Direct Slug Navigation & Hydration Resilience (BR-009, KPI-003)', () => {
  test('direct navigation to localized product slug loads without 404 blinks', async ({ page }) => {
    // Navigate directly to target slug
    await page.goto('/en/products/studienkolleg-t-kurs-prep');

    // Wait for the heading to render
    const heading = page.locator('h1');
    await expect(heading).toBeVisible({ timeout: 5000 });

    // Ensure no 404 error card was rendered
    await expect(page.locator('text=Service Not Found')).not.toBeVisible();
    await expect(page.locator('text=Product not found')).not.toBeVisible();

    // Verify price formatting contains EGP
    await expect(page.locator('text=EGP')).toBeVisible();
  });

  test('legacy non-prefixed product URL redirects to canonical /en/ path', async ({ page }) => {
    await page.goto('/products/studienkolleg-t-kurs-prep');
    await expect(page).toHaveURL(/\/en\/products\/studienkolleg-t-kurs-prep/);
  });

  test('direct navigation to non-existent slug displays localized 404 card', async ({ page }) => {
    await page.goto('/en/products/completely-invalid-slug');
    await expect(page.locator('text=Service Not Found')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Back to Services Catalog')).toBeVisible();
  });
});
