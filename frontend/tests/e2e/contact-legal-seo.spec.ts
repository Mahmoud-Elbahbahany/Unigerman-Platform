import { test, expect } from '@playwright/test';

test.describe('contact legal seo', () => {
  test('contact page shows both branches', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/en/contact');
    await expect(page.getByRole('heading', { name: 'New Cairo Headquarters' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Maadi Branch' })).toBeVisible();
  });

  test('legal routes render', async ({ page }) => {
    for (const path of ['/en/refund-policy', '/en/privacy-policy', '/en/terms']) {
      const response = await page.goto(path);
      expect(response?.ok()).toBeTruthy();
    }
  });

  test('sitemap and robots are public', async ({ request }) => {
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.ok()).toBeTruthy();
    const xml = await sitemap.text();
    expect(xml).toContain('<urlset');
    expect(xml).not.toContain('/categories/');
    const robots = await request.get('/robots.txt');
    expect(robots.ok()).toBeTruthy();
    const rules = await robots.text();
    expect(rules).toContain('Disallow: /api/');
    expect(rules).not.toContain('secure-admin');
  });
});
