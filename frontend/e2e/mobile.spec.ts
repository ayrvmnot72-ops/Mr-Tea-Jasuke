import { test, expect } from '@playwright/test';
import { masukSebagai } from './helpers';

test.describe('mobile viewport 360px', () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test('login dan navigasi tab bawah tanpa scroll horizontal', async ({ page }) => {
    await masukSebagai(page, 'kasir');
    await expect(page.getByRole('heading', { name: /Catat pesanan/ })).toBeVisible();
    
    const body = page.locator('body');
    const scrollWidth = await body.evaluate((el) => el.scrollWidth);
    const clientWidth = await body.evaluate((el) => el.clientWidth);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);

    await page.getByRole('link', { name: /Stok/ }).first().click();
    await expect(page.getByRole('heading', { name: 'Stok bahan' })).toBeVisible();
  });

  test('tabel riwayat pesanan menjadi kartu', async ({ page }) => {
    await masukSebagai(page, 'kasir');
    await page.goto('/pesanan');
    await expect(page.getByRole('heading', { name: /Riwayat pesanan/ })).toBeVisible();
    
    const table = page.locator('table');
    await expect(table).toBeHidden();
    const cards = page.locator('ul[aria-label*="pesanan"] > li');
    if (await cards.count() > 0) {
      await expect(cards.first()).toBeVisible();
    }
  });

  test('nota PoS sticky di bawah layar mobile', async ({ page }) => {
    await masukSebagai(page, 'kasir');
    await expect(page.getByRole('heading', { name: /Catat pesanan/ })).toBeVisible();
    
    await page.getByRole('button', { name: /^Teh Original/ }).first().click();
    const notaBar = page.getByRole('button', { name: /Lihat nota/ });
    await expect(notaBar).toBeVisible();
    await expect(notaBar.getByText(/1/)).toBeVisible();
  });
});
