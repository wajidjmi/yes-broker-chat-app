import { readFileSync } from 'node:fs';
import { expect, type APIRequestContext, type Browser, type Page } from '@playwright/test';

export const randomPhone = () => `9${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;

/** Stack navigation mein pichhli screens bhi DOM mein rehti hain — sirf jo dikh raha hai */
export const visible = (page: Page, text: string | RegExp) =>
  page.getByText(text, { exact: true }).filter({ visible: true }).first();

export const visibleLabel = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true }).first();

export const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true }).first();

/** Galat HTML (button ke andar button waghera) — React dev mein console error deta hai */
const DOM_NESTING = /cannot (contain a nested|appear as a (descendant|child) of)/;

/** Har page ke console errors jama karo; test ke end mein `expectNoDomErrors()` */
function watchConsole(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && DOM_NESTING.test(m.text())) errors.push(m.text());
  });
  return () => expect(errors, 'invalid HTML nesting on page').toEqual([]);
}

/** Naya browser user: login → OTP → naam → Home feed */
export async function signUp(browser: Browser, name: string) {
  const phone = randomPhone();
  const context = await browser.newContext();
  const page = await context.newPage();
  const expectNoDomErrors = watchConsole(page);
  await page.goto('/');

  await page.getByLabel('Mobile number').fill(phone);
  await page.getByRole('button', { name: 'Send OTP' }).click();
  await page.getByLabel('OTP').fill('123456');
  await page.getByRole('button', { name: 'Verify' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Get started' }).click();

  await expect(visibleLabel(page, 'Search listings')).toBeVisible();
  return { page, phone, expectNoDomErrors };
}

export async function openTab(page: Page, tab: 'Home' | 'Search' | 'Chats' | 'Profile') {
  await page.getByRole('tab', { name: tab }).filter({ visible: true }).first().click();
}

export async function sendMessage(page: Page, text: string) {
  await visibleLabel(page, 'Type a message').fill(text);
  await button(page, 'Send').click();
}

/** Pehle se bana user (naam set hai) — login ke baad seedha Home */
export async function logIn(browser: Browser, phone: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const expectNoDomErrors = watchConsole(page);
  await page.goto('/');
  await page.getByLabel('Mobile number').fill(phone);
  await page.getByRole('button', { name: 'Send OTP' }).click();
  await page.getByLabel('OTP').fill('123456');
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(visibleLabel(page, 'Search listings')).toBeVisible();
  return { page, phone, expectNoDomErrors };
}

// ---------- Seedha API se data (UI ke bina, test fast rahe) ----------

const API = process.env.E2E_API_URL ?? 'http://localhost:4000';

export interface ApiUser {
  phone: string;
  auth: { Authorization: string };
}

export async function apiUser(
  request: APIRequestContext,
  profile: { name: string; role?: string; companyName?: string },
): Promise<ApiUser> {
  const phone = randomPhone();
  await request.post(`${API}/v1/auth/otp/request`, { data: { phone } });
  const res = await request.post(`${API}/v1/auth/otp/verify`, { data: { phone, otp: '123456' } });
  const auth = { Authorization: `Bearer ${(await res.json()).accessToken}` };
  expect((await request.patch(`${API}/v1/me`, { headers: auth, data: profile })).ok()).toBe(true);
  return { phone, auth };
}

export async function apiListing(
  request: APIRequestContext,
  user: ApiUser,
  overrides: Record<string, unknown>,
) {
  const res = await request.post(`${API}/v1/listings`, {
    headers: user.auth,
    data: {
      listingType: 'sale',
      propertyType: 'flat',
      title: '3 BHK Flat in Sector 49',
      bhk: 3,
      area: { value: 1650, unit: 'sqft', kind: 'super_built_up' },
      floor: 4,
      totalFloors: 12,
      facing: 'east',
      price: 18_500_000,
      location: {
        lat: 28.4595,
        lng: 77.0266,
        address: 'Tower B, Orchid Petals',
        locality: 'Sector 49',
        city: 'Gurugram',
        pincode: '122018',
      },
      ...overrides,
    },
  });
  expect(res.status()).toBe(201);
  return (await res.json()) as { id: string; title: string };
}

/** Asli photo upload (nakli link nahi — warna feed mein toota card dikhta hai). Returns "/uploads/…" */
export async function apiPhoto(request: APIRequestContext, user: ApiUser) {
  const res = await request.post(`${API}/v1/media`, {
    headers: user.auth,
    multipart: {
      file: {
        name: 'flat.png',
        mimeType: 'image/png',
        buffer: readFileSync('e2e/fixtures/flat.png'),
      },
    },
  });
  expect(res.ok()).toBe(true);
  return ((await res.json()) as { url: string }).url;
}
