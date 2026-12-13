import { test, expect } from '@playwright/test';
import { masukSebagai } from './helpers';

test('token tidak valid dibersihkan dan halaman ditolak', async ({ page }) => {
  // Bentuk persist zustand: { state: { token, pengguna }, version }.
  await page.context().addInitScript(() => {
    sessionStorage.setItem(
      'mrtea-auth',
      JSON.stringify({
        state: {
          token: 'mock.999',
          pengguna: { id: 999, nama: 'X', username: 'x', peran: 'kasir' },
        },
        version: 0,
      }),
    );
  });
  await page.goto('/pos');
  await expect(page).toHaveURL(/\/login/);
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem('mrtea-auth')))
    .not.toContain('mock.999');
});
