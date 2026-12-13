import { test, expect, type Page } from '@playwright/test';
import { masukSebagai, keluar } from './helpers';

export async function buatPesananKasir(page: Page) {
  await masukSebagai(page, 'kasir');
  await expect(page.getByRole('heading', { name: /Catat pesanan/ })).toBeVisible();
  await page.getByRole('button', { name: /^Teh Original, Rp/ }).first().click();
  await expect(page.getByRole('button', { name: /1 di nota/ })).toBeVisible();
  const simpan = page.getByRole('button', { name: /^Simpan( Pesanan)?$/ }).filter({ visible: true }).first();
  await expect(simpan).toBeEnabled();
  await simpan.click();
  await expect(page.getByText(/Pesanan #\d+ tersimpan/)).toBeVisible({ timeout: 15_000 });
}

export async function bukaPesananTerbaru(page: Page) {
  await page.goto('/pesanan');
  await expect(page.getByRole('heading', { name: /Riwayat pesanan/ })).toBeVisible();
  const item = page.locator('tbody tr:visible, ul[aria-label*="pesanan"] > li:visible').first();
  await expect(item).toBeVisible();
  await item.click();
}

test.describe('pencatatan dan pembatalan pesanan', () => {
  test.setTimeout(60_000);
  test('kasir mencatat pesanan, pemilik membatalkan dengan alasan', async ({ page }) => {
    await buatPesananKasir(page);
    await keluar(page);
    await masukSebagai(page, 'owner');
    await bukaPesananTerbaru(page);

    await page.getByRole('button', { name: /Batalkan Pesanan/ }).first().click();
    await page.getByLabel('Alasan pembatalan').fill('Pembeli membatalkan pesanan.');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Batalkan Pesanan' }).click();
    await expect(page.getByText(/Pesanan dibatalkan/)).toBeVisible({ timeout: 15_000 });

    // Status di tabel berubah menjadi Dibatalkan (di layar lebar; di ponsel kolom status disembunyikan).
    if ((page.viewportSize()?.width ?? 1024) >= 768) {
      await expect(page.getByRole('cell', { name: /Dibatalkan/ })).toBeVisible({ timeout: 15_000 });
    }
  });
});
