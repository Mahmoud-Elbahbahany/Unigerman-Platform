import { test, expect } from '@playwright/test';

const langs = ['en', 'ar'] as const;
const fragments = ['cars', 'agriculture', 'events'] as const;

test.describe('partnerships and corporate sectors', () => {
  for (const lang of langs) {
    test(`${lang} partnerships opens on universities`, async ({ page }) => {
      await page.goto(`/${lang}/partnerships`);
      await expect(page.getByRole('tab', { selected: true })).toContainText(lang === 'ar' ? 'الجامعات' : 'Universities');
    });

    for (const fragment of fragments) {
      test(`${lang} services #${fragment} shows the heading`, async ({ page }) => {
        await page.goto(`/${lang}/services#${fragment}`);
        const heading = page.locator(`#${fragment} h2`);
        await expect(heading).toBeInViewport();
      });
    }

    test(`${lang} unknown fragment stays on the services page`, async ({ page }) => {
      await page.goto(`/${lang}/services#missing`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('text=Error')).toHaveCount(0);
    });
  }

  test('reduced motion jumps and layout shift stays within limits', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/en/services#agriculture');
    await expect(page.locator('#agriculture h2')).toBeInViewport();
    const cls = await page.evaluate(() => {
      const entries = performance.getEntriesByType('layout-shift') as Array<{ value: number; hadRecentInput: boolean }>;
      return entries.filter((entry) => !entry.hadRecentInput).reduce((sum, entry) => sum + entry.value, 0);
    });
    expect(cls).toBeLessThan(0.02);
  });
});
