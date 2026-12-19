import { expect, test } from '@playwright/test';
import { apiListing, apiUser, button, openTab, signUp, visible, visibleLabel } from './helpers';

test('listing report: reason chuno (bina reason = field ke neeche error), bhejo → "Report sent"', async ({
  browser,
  request,
}) => {
  const tag = `E2E${Date.now().toString(36)}`;
  const broker = await apiUser(request, { name: 'Report Broker', role: 'broker' });
  const title = `Report Flat ${tag}`;
  await apiListing(request, broker, { title });

  const buyer = await signUp(browser, 'Report Buyer');
  const page = buyer.page;
  await visibleLabel(page, 'Search listings').fill(tag);
  await visible(page, title).click();
  await button(page, 'Report this listing').click();

  await button(page, 'Send report').click();
  await expect(visible(page, 'Choose a reason')).toBeVisible();

  await page.getByRole('radio', { name: 'Something else' }).filter({ visible: true }).click();
  await button(page, 'Send report').click();
  await expect(visible(page, 'Tell us what is wrong (at least 10 characters)')).toBeVisible();

  await page
    .getByRole('radio', { name: 'Fake listing or photos' })
    .filter({ visible: true })
    .click();
  await button(page, 'Send report').click();
  await expect(visible(page, 'Report sent')).toBeVisible();
  await button(page, 'Done').click();
  await expect(visible(page, title)).toBeVisible();

  buyer.expectNoDomErrors();
});

test('account delete: DELETE likhna padta hai → login screen; doosre ki chat mein "Deleted account", reply band', async ({
  browser,
}) => {
  const tag = `E2E${Date.now().toString(36)}`;
  const leaving = await signUp(browser, `Leaving ${tag}`);
  const staying = await signUp(browser, `Staying ${tag}`);

  // Number se chat (staying → leaving), ek message
  await openTab(staying.page, 'Chats');
  await button(staying.page, 'New chat').click();
  await staying.page.getByLabel('Phone number').fill(leaving.phone);
  await button(staying.page, 'Start chat').click();
  await visibleLabel(staying.page, 'Type a message').fill('Hello before delete');
  await button(staying.page, 'Send').click();

  // Leaving: Profile → Delete account
  const page = leaving.page;
  await openTab(page, 'Profile');
  await page.getByRole('link', { name: 'Delete account' }).filter({ visible: true }).click();
  await expect(visible(page, "This can't be undone.")).toBeVisible();
  await button(page, 'Delete my account').click();
  await expect(visible(page, 'Please type DELETE in the box above')).toBeVisible();
  await visibleLabel(page, 'Type DELETE to confirm').fill('delete');
  await button(page, 'Delete my account').click();
  await expect(page.getByLabel('Mobile number')).toBeVisible();

  // Staying: chat list reload → "Deleted account", input ki jagah note
  // Chat list dobara server se (staying abhi chat screen pe hai — wahan tabs nahi)
  await staying.page.goto('/chats');
  await visible(staying.page, 'Deleted account').click();
  await expect(
    visible(staying.page, "This account has been deleted. You can't reply to this chat."),
  ).toBeVisible();
  await expect(visibleLabel(staying.page, 'Type a message')).toHaveCount(0);

  leaving.expectNoDomErrors();
  staying.expectNoDomErrors();
});
