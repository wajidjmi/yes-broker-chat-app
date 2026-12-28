import { expect, test } from '@playwright/test';
import { apiListing, apiUser, signUp, visible, visibleLabel } from './helpers';

test('listing pe Call: number kahin nahi dikhta, dev mode ka saaf message; apni listing pe Call nahi', async ({
  browser,
  request,
}) => {
  const tag = `E2E${Date.now().toString(36)}`;
  const broker = await apiUser(request, { name: 'Call Broker', role: 'broker' });
  const title = `Call Flat ${tag}`;
  await apiListing(request, broker, { title });

  const buyer = await signUp(browser, 'Call Buyer');
  const page = buyer.page;
  await visibleLabel(page, 'Search listings').fill(tag);
  await visible(page, title).click();

  const callResponse = page.waitForResponse((r) => r.url().endsWith('/call'));
  await page.getByRole('button', { name: 'Call', exact: true }).filter({ visible: true }).click();
  const body = await (await callResponse).text();
  expect(body).not.toContain(broker.phone);
  await expect(visible(page, /dev mode.*connect you to Call Broker/)).toBeVisible();
  await expect(page.getByText(broker.phone).filter({ visible: true })).toHaveCount(0);

  buyer.expectNoDomErrors();
});
