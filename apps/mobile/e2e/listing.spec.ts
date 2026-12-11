import { expect, test } from '@playwright/test';
import { button, sendMessage, signUp, visible, visibleLabel } from './helpers';

// Playwright relative path ko apps/mobile (cwd) se dhoondta hai
const PHOTO = 'e2e/fixtures/flat.png';

test('broker wizard se property post karta hai (photo ke saath), buyer feed mein dekh ke Chat karta hai', async ({
  browser,
}) => {
  const ramesh = await signUp(browser, 'Ramesh Broker');
  const { page } = ramesh;
  const title = `3 BHK Flat E2E ${Date.now().toString(36)}`;

  // Step 1: Type
  await button(page, 'Post property').click();
  await expect(visible(page, 'What are you posting?')).toBeVisible();
  await button(page, 'Next').click();
  await expect(visible(page, 'Choose at least one property type')).toBeVisible(); // bina chune aage nahi
  await page.getByRole('checkbox', { name: 'Sale', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Flat', exact: true }).click();
  await button(page, 'Next').click();

  // Step 2: Details
  await expect(visible(page, 'Property details')).toBeVisible();
  await page.getByRole('radio', { name: '3', exact: true }).click();
  await button(page, 'Next').click();
  await expect(visible(page, 'Enter the area')).toBeVisible();
  await visibleLabel(page, 'Area').fill('1650');
  await visibleLabel(page, 'Floor no. (0 = ground)').fill('4');
  await visibleLabel(page, 'Total floors').fill('12');
  await page.getByRole('radio', { name: 'East', exact: true }).click();
  await button(page, 'Next').click();

  // Step 3: Price — rate apne aap
  await visibleLabel(page, 'Price (₹)').fill('18500000');
  await expect(visible(page, '= ₹1.85 Cr · ₹11,212 / sqft')).toBeVisible();
  await button(page, 'Next').click();

  // Step 4: Location — city chuno (headless browser mein GPS nahi)
  await page.getByRole('radio', { name: 'Gurugram', exact: true }).click();
  await visibleLabel(page, 'Address (tower / house no., society)').fill('Tower B, Orchid Petals');
  await visibleLabel(page, 'Locality / sector').fill('Sector 49');
  await visibleLabel(page, 'Pincode').fill('122018');
  await button(page, 'Next').click();

  // Step 5: Photos + title
  await button(page, 'Post listing').click(); // bina photo → error
  await expect(
    visible(page, 'Add at least 1 photo — listings with photos get more leads'),
  ).toBeVisible();
  const chooser = page.waitForEvent('filechooser');
  await button(page, 'Add photo').click();
  await (await chooser).setFiles(PHOTO);
  await expect(visible(page, 'Cover')).toBeVisible();
  await visibleLabel(page, 'Title').fill(title);
  await button(page, 'Post listing').click();

  // Wapas Home — search pe nayi listing
  await visibleLabel(page, 'Search listings').fill(title);
  const myCard = page
    .getByTestId(/^listing-/)
    .filter({ hasText: title })
    .filter({ visible: true });
  await expect(myCard).toBeVisible();
  await expect(myCard.getByText('Your listing')).toBeVisible();
  await expect(myCard.locator('img')).toHaveCount(1); // photo upload hui aur dikh rahi hai
  await page.screenshot({ path: 'e2e/.results/home-feed.png' });

  // Doosra user (buyer) feed mein dekhta hai aur Chat dabata hai
  const suresh = await signUp(browser, 'Suresh Buyer');
  await visibleLabel(suresh.page, 'Search listings').fill(title);
  await button(suresh.page, `Chat about ${title}`).click();
  await expect(visible(suresh.page, 'Ramesh Broker')).toBeVisible(); // chat header
  await sendMessage(suresh.page, 'Ye flat abhi available hai?');

  // Ramesh ko message aata hai
  await ramesh.page.getByRole('tab', { name: 'Chats' }).filter({ visible: true }).first().click();
  await expect(
    ramesh.page.getByRole('button', { name: /Chat with Suresh Buyer, 1 unread/ }),
  ).toBeVisible();

  await page.screenshot({ path: 'e2e/.results/chats-after-lead.png' });
  ramesh.expectNoDomErrors();
  suresh.expectNoDomErrors();
});
