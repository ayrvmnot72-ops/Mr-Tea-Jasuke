import { test, expect } from '@playwright/test';
import { masukSebagai } from './helpers';

test.describe('shift', () => {
  test('shift aktif menampilkan status dan aksi cepat (SHF)', async ({ page }) => {
    await masukSebagai(page, 'kasir');
    await page.goto('/shift');
    await expect(page.getByRole('heading', { name: /Shift Pagi sedang berjalan/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Catat pesanan/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Tutup shift/ })).toBeVisible();
  });

  test('tutup shift menolak hitungan stok yang belum lengkap (TUT)', async ({ page }) => {
    await masukSebagai(page, 'kasir');
    await page.goto('/shift/tutup');
    await expect(page.getByRole('heading', { name: /Tutup Shift Pagi/ })).toBeVisible();

    await page.getByRole('button', { name: 'Mulai hitung stok' }).click();
    await expect(page.getByText(/\d+ dari \d+ bahan terisi/)).toBeVisible();

    // Auto-fill mengisi stok sistem; kosongkan satu input untuk cek validasi wajib isi.
    await page.getByRole("textbox").first().clear();

    // Belum semua bahan valid: wizard harus menolak lanjut dan tetap di langkah hitung stok.
    await page.getByRole('button', { name: 'Tinjau selisih' }).click();
    await expect(page.getByText('Masih ada bahan yang belum diisi')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tinjau selisih' })).toBeVisible();
  });
});
