import { expect, test } from '@playwright/test';

// Backend nahi chahiye — login screen se hi khulti hain
test('login screen se Terms aur Privacy Policy khulti hain', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('By continuing, you agree to our')).toBeVisible();

  await page.getByRole('link', { name: 'Privacy Policy' }).click();
  await expect(
    page.getByRole('heading', { name: 'Privacy Policy' }).filter({ visible: true }).first(),
  ).toBeVisible();
  await expect(page.getByText('1. Data we collect and why')).toBeVisible();
  await expect(page.getByText(/Draft for the closed beta/)).toBeVisible();

  await page.goBack();
  await page.getByRole('link', { name: 'Terms of Service' }).click();
  await expect(page.getByText('4. Things you must not do')).toBeVisible();
});
