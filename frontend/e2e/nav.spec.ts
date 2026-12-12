import { test, expect } from '@playwright/test';
import { masukSebagai } from './helpers';

test('kasir memiliki akses navigasi operasional (NAV)', async ({ page }) => {
  await masukSebagai(page, 'kasir');
  await expect(page.getByRole('link', { name: 'Shift' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'PoS' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Stok' })).toBeVisible();

  // Kasir tidak dapat mengakses menu pemilik.
  await expect(page.getByRole('link', { name: /Beranda/ }).first()).toBeHidden();
  await expect(page.getByRole('link', { name: /Rekap/ }).first()).toBeHidden();

  // Coba akses paksa: harus redirect 403 Forbidden.
  await page.goto('/pemilik/beranda');
  await expect(page.getByText('Halaman ini khusus pemilik')).toBeVisible();
});

test('pemilik memiliki akses navigasi penuh (NAV)', async ({ page }) => {
  await masukSebagai(page, 'owner');
  await expect(page.getByRole('link', { name: /Beranda/ }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Rekap/ }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Stok' })).toBeVisible();

  // Pemilik dapat navigasi ke halaman master; pada ponsel link ada di sheet "Lainnya".
  const menuMaster = page.getByRole('link', { name: 'Menu dan takaran' });
  if (await menuMaster.isVisible()) {
    await menuMaster.click();
  } else {
    await page.getByRole('button', { name: 'Lainnya' }).click();
    await page.getByRole('link', { name: 'Menu dan takaran' }).click();
  }
  await expect(page.getByRole('heading', { name: /Menu dan takaran/ })).toBeVisible();
});
