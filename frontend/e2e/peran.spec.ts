import { test, expect } from '@playwright/test';
import { masukSebagai } from './helpers';

test('pemilik bisa membuka halaman master menu', async ({ page }) => {
  await masukSebagai(page, 'owner');
  await page.goto('/pemilik/master/menu');
  await expect(page.getByRole('heading', { name: 'Menu dan takaran' })).toBeVisible();
});

test('kasir ditolak saat membuka halaman khusus pemilik', async ({ page }) => {
  await masukSebagai(page, 'kasir');
  await page.goto('/pemilik/rekap');
  await expect(page.getByText('Halaman ini khusus pemilik')).toBeVisible();
  await expect(page.getByText(/tidak punya akses/)).toBeVisible();
});

test('kasir tetap bisa membuka halaman stok bersama', async ({ page }) => {
  await masukSebagai(page, 'kasir');
  await page.goto('/stok');
  await expect(page.getByRole('heading', { name: 'Stok bahan' })).toBeVisible();
});
