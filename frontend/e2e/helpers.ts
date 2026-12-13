import { expect, type Page } from '@playwright/test';

/** Login lalu matikan tur onboarding agar overlay driver.js tidak menghalangi klik. */
export async function masukSebagai(page: Page, username: 'owner' | 'kasir' = 'kasir') {
  await page.goto('/login');
  await page.getByLabel('Nama pengguna', { exact: true }).fill(username);
  await page.getByLabel('Kata sandi', { exact: true }).fill(username === 'owner' ? 'owner123' : 'kasir123');
  await page.getByRole('button', { name: 'Masuk' }).click();
  await expect(page).not.toHaveURL(/\/login/);

  // Tur onboarding muncul 900 ms setelah login dan menutupi halaman. Tandai selesai lalu muat ulang.
  const id = await page.evaluate(() => {
    const raw = sessionStorage.getItem('mrtea-auth');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: { pengguna?: { id?: string } } };
    return parsed.state?.pengguna?.id ?? null;
  });
  if (id) {
    await page.evaluate((userId) => localStorage.setItem(`mrtea-tur-v1:${userId}`, 'selesai'), id);
    await page.reload();
  }
  await page.locator('.driver-overlay').waitFor({ state: 'detached', timeout: 5_000 }).catch(() => {});
}

export async function keluar(page: Page) {
  // Di ponsel tombol keluar ada di menu akun, di desktop ada di sidebar.
  const menuAkun = page.getByLabel(/Menu akun/);
  if (await menuAkun.isVisible()) {
    await menuAkun.click();
    await page.getByRole('menuitem', { name: 'Keluar' }).click();
  } else {
    await page.getByRole('button', { name: 'Keluar', exact: true }).first().click();
  }
  const dialog = page.getByRole('alertdialog');
  if (await dialog.isVisible()) await dialog.getByRole('button', { name: 'Keluar' }).click();
  await expect(page).toHaveURL(/\/login/);
}
