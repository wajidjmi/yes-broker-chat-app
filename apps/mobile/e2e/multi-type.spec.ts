import { expect, test } from '@playwright/test';
import { button, openTab, signUp, visible, visibleLabel } from './helpers';

const PHOTO = 'e2e/fixtures/flat.png';

test('ek listing Sale + Rent (alag price) aur Flat + Builder Floor: Buy aur Rent dono mein, Profile pe dono status', async ({
  browser,
}) => {
  const broker = await signUp(browser, 'Multi Broker');
  const { page } = broker;
  const title = `3 BHK Sale or Rent E2E ${Date.now().toString(36)}`;

  // Step 1: dono listing types + dono property types
  await button(page, 'Post property').click();
  await expect(
    visible(page, 'You can choose more than one — e.g. Sale and Rent, or Shop and Office.'),
  ).toBeVisible();
  for (const name of ['Sale', 'Resale'])
    await page.getByRole('checkbox', { name, exact: true }).click();
  await button(page, 'Next').click();
  await expect(visible(page, 'Choose either Sale or Resale, not both')).toBeVisible();
  await page.getByRole('checkbox', { name: 'Resale', exact: true }).click();
  for (const name of ['Rent', 'Flat', 'Builder Floor'])
    await page.getByRole('checkbox', { name, exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Rent', exact: true })).toBeChecked();
  await button(page, 'Next').click();

  // Step 2
  await expect(visible(page, 'Flat, Builder Floor · Sale, Rent')).toBeVisible();
  await page.getByRole('radio', { name: '3', exact: true }).click();
  await visibleLabel(page, 'Area').fill('1650');
  await visibleLabel(page, 'Floor no. (0 = ground)').fill('4');
  await visibleLabel(page, 'Total floors').fill('12');
  await button(page, 'Next').click();

  // Step 3: har type ki apni price; rent khaali → error usi field ke neeche
  await visibleLabel(page, 'Sale price (₹)').fill('18500000');
  await button(page, 'Next').click();
  await expect(visible(page, 'Enter the price (numbers only, e.g. 18500000)')).toBeVisible();
  await visibleLabel(page, 'Monthly rent (₹)').fill('45000');
  await visibleLabel(page, 'Rent security deposit (₹, optional)').fill('90000');
  await expect(visible(page, '= ₹45,000/month')).toBeVisible();
  await button(page, 'Next').click();

  // Step 4 + 5
  await page.getByRole('radio', { name: 'Gurugram', exact: true }).click();
  await visibleLabel(page, 'Address (tower / house no., society)').fill('Tower C, Orchid Petals');
  await visibleLabel(page, 'Locality / sector').fill('Sector 49');
  await visibleLabel(page, 'Pincode').fill('122018');
  await button(page, 'Next').click();
  const chooser = page.waitForEvent('filechooser');
  await button(page, 'Add photo').click();
  await (await chooser).setFiles(PHOTO);
  await visibleLabel(page, 'Title').fill(title);
  await button(page, 'Post listing').click();
  await expect(visibleLabel(page, 'Search listings')).toBeVisible();

  // ---- Buyer: Buy mein sale ki price, Rent mein rent ki price ----
  const buyer = await signUp(browser, 'Multi Buyer');
  const b = buyer.page;
  await visibleLabel(b, 'Search listings').fill(title);
  const card = b
    .getByTestId(/^listing-/)
    .filter({ hasText: title })
    .filter({ visible: true });
  await b.getByRole('tab', { name: 'Buy', exact: true }).filter({ visible: true }).first().click();
  await expect(card.getByText('₹1.85 Cr')).toBeVisible();
  await expect(card.getByText('SALE · RENT')).toBeVisible();
  await expect(card.getByText('Also for Rent: ₹45,000/month')).toBeVisible();
  await b.getByRole('tab', { name: 'Rent', exact: true }).filter({ visible: true }).first().click();
  await expect(card.getByText('₹45,000/month', { exact: true })).toBeVisible();
  await expect(card.getByText('RENT · SALE')).toBeVisible();

  // Detail: dono prices + rent ka deposit
  await card
    .getByRole('button', { name: new RegExp(title) })
    .first()
    .click();
  await expect(visible(b, 'Rent price')).toBeVisible();
  await expect(visible(b, '₹45,000/month · Deposit ₹90,000')).toBeVisible();
  await expect(visible(b, 'Flat, Builder Floor · Sale, Rent')).toBeVisible();

  // ---- Broker Profile: Mark sold aur Mark rented dono; edit mein dono prices bhare ----
  await openTab(page, 'Profile');
  await expect(button(page, `Mark sold: ${title}`)).toBeVisible();
  await expect(button(page, `Mark rented: ${title}`)).toBeVisible();
  await button(page, `Edit: ${title}`).click();
  await expect(page.getByRole('checkbox', { name: 'Builder Floor', exact: true })).toBeChecked();
  for (let i = 0; i < 2; i++) await button(page, 'Next').click();
  await expect(visibleLabel(page, 'Sale price (₹)')).toHaveValue('18500000');
  await expect(visibleLabel(page, 'Monthly rent (₹)')).toHaveValue('45000');

  broker.expectNoDomErrors();
  buyer.expectNoDomErrors();
});
