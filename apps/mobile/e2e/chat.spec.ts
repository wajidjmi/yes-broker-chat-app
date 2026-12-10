import { expect, test, type Browser, type Page } from '@playwright/test';

const randomPhone = () => `9${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;

/** Naya browser user: login → OTP → naam */
async function signUp(browser: Browser, name: string) {
  const phone = randomPhone();
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/');

  await page.getByLabel('Mobile number').fill(phone);
  await page.getByRole('button', { name: 'OTP bhejo' }).click();
  await page.getByLabel('OTP').fill('123456');
  await page.getByRole('button', { name: 'Verify' }).click();
  await page.getByLabel('Naam').fill(name);
  await page.getByRole('button', { name: 'Shuru karo' }).click();

  await expect(visible(page, 'Abhi koi chat nahi')).toBeVisible();
  return { page, phone };
}

/** Stack navigation mein pichhli screens bhi DOM mein rehti hain — sirf jo dikh raha hai */
const visible = (page: Page, text: string) =>
  page.getByText(text, { exact: true }).filter({ visible: true }).first();

const visibleLabel = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true }).first();

async function send(page: Page, text: string) {
  await page.getByLabel('Message likho').filter({ visible: true }).fill(text);
  await page.getByRole('button', { name: 'Bhejo' }).filter({ visible: true }).click();
}

test('do brokers ke beech real-time chat: message, ticks, typing, reply', async ({ browser }) => {
  const ramesh = await signUp(browser, 'Ramesh Broker');
  const suresh = await signUp(browser, 'Suresh Owner');

  // Ramesh, Suresh ke number se chat shuru karta hai
  await ramesh.page.getByRole('button', { name: 'New chat' }).click();
  await ramesh.page.getByLabel('Kis number se chat karni hai?').fill(suresh.phone);
  await ramesh.page.getByRole('button', { name: 'Chat shuru karo' }).click();
  await expect(visible(ramesh.page, 'Suresh Owner')).toBeVisible();
  await expect(visibleLabel(ramesh.page, 'Message likho')).toBeVisible();

  await send(ramesh.page, '3BHK Sector 45 abhi available hai?');
  await expect(visible(ramesh.page, '3BHK Sector 45 abhi available hai?')).toBeVisible();

  // Suresh ki chat list mein bina refresh ke aata hai, unread badge ke saath
  const row = suresh.page.getByRole('button', { name: /Chat with Ramesh Broker, 1 unread/ });
  await expect(row).toBeVisible();
  await expect(visibleLabel(ramesh.page, 'Delivered')).toBeVisible(); // ✓✓

  await row.click();
  await expect(visible(suresh.page, '3BHK Sector 45 abhi available hai?')).toBeVisible();
  await expect(visibleLabel(ramesh.page, 'Read')).toBeVisible(); // ✓✓ blue

  // Suresh type karta hai → Ramesh ko "typing…"
  await visibleLabel(suresh.page, 'Message likho').fill('Haan');
  await expect(visible(ramesh.page, 'typing…')).toBeVisible();

  await suresh.page.getByRole('button', { name: 'Bhejo' }).filter({ visible: true }).click();
  await send(suresh.page, 'Kal 11 baje site visit kar lo');
  await expect(visible(ramesh.page, 'Kal 11 baje site visit kar lo')).toBeVisible();
  await expect(visible(ramesh.page, 'online')).toBeVisible();

  await ramesh.page.screenshot({ path: 'e2e/.results/ramesh-chat.png' });
  await suresh.page.screenshot({ path: 'e2e/.results/suresh-chat.png' });

  // Refresh ke baad bhi poori chat wapas (server se)
  await suresh.page.reload();
  await expect(visible(suresh.page, '3BHK Sector 45 abhi available hai?')).toBeVisible();
  await expect(visible(suresh.page, 'Kal 11 baje site visit kar lo')).toBeVisible();
});
