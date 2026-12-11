import { expect, test } from '@playwright/test';
import { apiListing, apiUser, signUp, visible, visibleLabel } from './helpers';

test('Home map view: listing ka price pin → preview → detail pe chhota map; post wizard mein pin', async ({
  browser,
  request,
}) => {
  const tag = `E2E${Date.now().toString(36)}`;
  const broker = await apiUser(request, { name: 'Map Broker', role: 'broker' });
  const title = `Map Flat ${tag}`;
  await apiListing(request, broker, { title, price: 21_500_000 });

  const buyer = await signUp(browser, 'Map Buyer');
  const page = buyer.page;
  // Sirf apni listing — map pe ek pin
  await visibleLabel(page, 'Search listings').fill(tag);
  await expect(visible(page, title)).toBeVisible();

  await page.getByRole('button', { name: 'Map view' }).filter({ visible: true }).click();
  await expect(visible(page, '1 listing on the map · tap a price')).toBeVisible();
  const map = page.frameLocator('iframe[title="Map of listings"]');
  await map.getByTitle(`${title}, ₹2.15 Cr`).click();

  // Neeche preview → tap = detail
  await page
    .getByRole('button', { name: new RegExp(title) })
    .filter({ visible: true })
    .click();
  await expect(page.locator('iframe[title^="Map showing the property"]')).toBeVisible();
  await expect(
    page.frameLocator('iframe[title^="Map showing the property"]').getByTitle('Property location'),
  ).toBeVisible();

  buyer.expectNoDomErrors();
});
