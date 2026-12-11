import { expect, test } from '@playwright/test';
import {
  apiListing,
  apiPhoto,
  apiUser,
  button,
  logIn,
  openTab,
  signUp,
  visible,
  visibleLabel,
} from './helpers';

test('broker Profile se apni listing edit karta hai (price, cover photo); buyer ko nayi price dikhti hai', async ({
  browser,
  request,
}) => {
  const tag = `E2E${Date.now().toString(36)}`;
  const title = `3 BHK Flat ${tag}`;
  const broker = await apiUser(request, { name: 'Kumar Broker', role: 'broker' });
  const [photoA, photoB] = [await apiPhoto(request, broker), await apiPhoto(request, broker)];
  await apiListing(request, broker, {
    title,
    reraNumber: 'RERA-E2E-1',
    photos: [{ url: photoA }, { url: photoB }],
  });

  // ---- Broker: Profile → Edit → wizard pehle se bhara ----
  const b = await logIn(browser, broker.phone);
  await openTab(b.page, 'Profile');
  await button(b.page, `Edit: ${title}`).click();
  await expect(visible(b.page, 'Edit property')).toBeVisible();
  await expect(b.page.getByRole('checkbox', { name: 'Flat', exact: true })).toBeChecked();
  await button(b.page, 'Next').click();
  await expect(visibleLabel(b.page, 'Area')).toHaveValue('1650');
  await button(b.page, 'Next').click();

  await visibleLabel(b.page, 'Price (₹)').fill('17500000');
  await expect(visible(b.page, '= ₹1.75 Cr · ₹10,606 / sqft')).toBeVisible();
  await button(b.page, 'Next').click();
  await expect(visibleLabel(b.page, 'Locality / sector')).toHaveValue('Sector 49');
  await button(b.page, 'Next').click();

  // Photos: 2 saved, doosri ko cover banao
  await expect(visible(b.page, 'Photos (2/20)')).toBeVisible();
  await button(b.page, 'Make photo 2 the cover').click();
  await expect(visibleLabel(b.page, 'Title')).toHaveValue(title);
  await button(b.page, 'Save changes').click();

  // Wapas Profile pe — nayi price
  await expect(button(b.page, `${title}, Live`)).toBeVisible();
  await expect(visible(b.page, '₹1.75 Cr')).toBeVisible();

  // Server pe: cover badla, wizard ke bahar ka field (RERA) bacha
  const mine = await request.get('http://localhost:4000/v1/me/listings', { headers: broker.auth });
  const saved = ((await mine.json()) as { id: string; title: string }[]).find(
    (l) => l.title === title,
  )!;
  const detail = await (
    await request.get(`http://localhost:4000/v1/listings/${saved.id}`, { headers: broker.auth })
  ).json();
  expect(detail).toMatchObject({
    price: 17_500_000,
    reraNumber: 'RERA-E2E-1',
    coverPhoto: { url: photoB },
  });

  // ---- Buyer: search mein nayi price ----
  const buyer = await signUp(browser, 'Neha Buyer');
  await openTab(buyer.page, 'Search');
  await visibleLabel(buyer.page, 'Search properties').fill(tag);
  await expect(visible(buyer.page, '1 property found')).toBeVisible();
  await expect(visible(buyer.page, '₹1.75 Cr')).toBeVisible();

  b.expectNoDomErrors();
  buyer.expectNoDomErrors();
});
