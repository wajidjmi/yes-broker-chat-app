import { expect, test } from '@playwright/test';
import {
  apiListing,
  apiUser,
  button,
  logIn,
  openTab,
  signUp,
  visible,
  visibleLabel,
} from './helpers';

test('search filters → listing detail → chat; broker ki profile mein views/leads, Mark sold', async ({
  browser,
  request,
}) => {
  const tag = `E2E${Date.now().toString(36)}`;
  const broker = await apiUser(request, {
    name: 'Kumar Broker',
    role: 'broker',
    companyName: 'Kumar Realty',
  });
  const flatTitle = `3 BHK Flat ${tag}`;
  const rentTitle = `2 BHK Flat ${tag}`;
  await apiListing(request, broker, { title: flatTitle });
  await apiListing(request, broker, {
    title: rentTitle,
    listingType: 'rent',
    bhk: 2,
    price: 38_000,
  });

  // ---- Buyer: Search A ----
  const buyer = await signUp(browser, 'Neha Buyer');
  const page = buyer.page;
  await openTab(page, 'Search');
  await visibleLabel(page, 'Search properties').fill(tag);
  await expect(visible(page, '2 properties found')).toBeVisible();

  await button(page, 'Filters').click();
  await page.getByRole('radio', { name: 'Buy', exact: true }).click();
  await page.getByRole('checkbox', { name: '3', exact: true }).click();
  await button(page, 'Show results').click();
  await expect(visible(page, '1 property found')).toBeVisible();
  await expect(button(page, 'Remove filter 3 BHK')).toBeVisible();
  await page.screenshot({ path: 'e2e/.results/search.png' });

  // ---- Listing B (detail) ----
  await button(page, `${flatTitle}, ₹1.85 Cr`).click();
  await expect(visible(page, '4th of 12')).toBeVisible();
  await expect(visible(page, '1,650 sqft (super) · ₹11,212/sqft')).toBeVisible();
  await expect(visible(page, 'Kumar Broker')).toBeVisible(); // posted by
  await page.screenshot({ path: 'e2e/.results/detail.png', fullPage: true });
  await button(page, 'Chat').click();
  await expect(visibleLabel(page, 'Type a message')).toBeVisible();

  // ---- Buyer: apna profile poora karo ----
  await page.goBack();
  await page.goBack();
  await openTab(page, 'Profile');
  await expect(visible(page, 'Choose your role')).toBeVisible();
  await button(page, 'Edit profile').click();
  await page.getByRole('radio', { name: 'Buyer', exact: true }).click();
  await button(page, 'Save').click();
  await expect(visible(page, 'Post your first property')).toBeVisible();

  // ---- Broker: Profile C ----
  const b = await logIn(browser, broker.phone);
  await openTab(b.page, 'Profile');
  await expect(visible(b.page, 'Kumar Realty · Broker')).toBeVisible();
  await expect(visible(b.page, 'Live · 2')).toBeVisible();
  const row = b.page.getByRole('button', { name: `${flatTitle}, Live` });
  await expect(row.getByText('1 view', { exact: true })).toBeVisible();
  await expect(row.getByText('1 lead', { exact: true })).toBeVisible();
  await button(b.page, `Mark sold: ${flatTitle}`).click();
  await expect(visible(b.page, 'Sold / Rented · 1')).toBeVisible();
  await b.page.screenshot({ path: 'e2e/.results/profile.png' });

  // Sold listing feed se gayab, rent wali abhi bhi
  await openTab(page, 'Home');
  await visibleLabel(page, 'Search listings').fill(tag);
  await expect(
    page.getByLabel(`${rentTitle}, ₹38,000/month`).filter({ visible: true }),
  ).toBeVisible();
  await expect(page.getByLabel(`${flatTitle}, ₹1.85 Cr`).filter({ visible: true })).toHaveCount(0);
  buyer.expectNoDomErrors();
  b.expectNoDomErrors();
});
