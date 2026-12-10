import { expect, type Browser, type Page } from '@playwright/test';

export const randomPhone = () => `9${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;

/** Stack navigation mein pichhli screens bhi DOM mein rehti hain — sirf jo dikh raha hai */
export const visible = (page: Page, text: string) =>
  page.getByText(text, { exact: true }).filter({ visible: true }).first();

export const visibleLabel = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true }).first();

export const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true }).first();

/** Naya browser user: login → OTP → naam → Home feed */
export async function signUp(browser: Browser, name: string) {
  const phone = randomPhone();
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/');

  await page.getByLabel('Mobile number').fill(phone);
  await page.getByRole('button', { name: 'Send OTP' }).click();
  await page.getByLabel('OTP').fill('123456');
  await page.getByRole('button', { name: 'Verify' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Get started' }).click();

  await expect(visibleLabel(page, 'Search listings')).toBeVisible();
  return { page, phone };
}

export async function openTab(page: Page, tab: 'Home' | 'Chats') {
  await page.getByRole('tab', { name: tab }).filter({ visible: true }).first().click();
}

export async function sendMessage(page: Page, text: string) {
  await visibleLabel(page, 'Type a message').fill(text);
  await button(page, 'Send').click();
}
