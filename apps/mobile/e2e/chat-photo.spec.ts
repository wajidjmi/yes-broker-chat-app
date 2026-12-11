import { expect, test } from '@playwright/test';
import { openTab, signUp, visible, visibleLabel } from './helpers';

test('chat mein photo: gallery se chuno → doosre ko dikhti hai → tap = poori screen; chat list mein "📷 Photo"', async ({
  browser,
}) => {
  const ramesh = await signUp(browser, 'Ramesh Broker');
  const suresh = await signUp(browser, 'Suresh Owner');
  await openTab(ramesh.page, 'Chats');
  await ramesh.page.getByRole('button', { name: 'New chat' }).click();
  await ramesh.page.getByLabel('Phone number').fill(suresh.phone);
  await ramesh.page.getByRole('button', { name: 'Start chat' }).click();
  await expect(visibleLabel(ramesh.page, 'Type a message')).toBeVisible();

  const chooser = ramesh.page.waitForEvent('filechooser');
  await visibleLabel(ramesh.page, 'Send photo').click();
  await (await chooser).setFiles('e2e/fixtures/flat.png');

  // Upload ke baad bubble — server tak pahunchi (✓✓ jab Suresh online)
  const mine = ramesh.page
    .getByRole('button', { name: 'Photo', exact: true })
    .filter({ visible: true });
  await expect(mine).toBeVisible();
  await expect(mine.locator('img')).toHaveAttribute('src', /\/uploads\//);

  // Suresh: chat list mein "📷 Photo", kholo to photo, tap = poori screen
  await openTab(suresh.page, 'Chats');
  const row = suresh.page.getByRole('button', { name: /Chat with Ramesh Broker, 1 unread/ });
  await expect(row).toContainText('📷 Photo');
  await row.click();
  const theirs = suresh.page
    .getByRole('button', { name: 'Photo', exact: true })
    .filter({ visible: true });
  await expect(theirs).toBeVisible();
  await theirs.click();
  await expect(visible(suresh.page, '1 / 1')).toBeVisible();
  await suresh.page.getByRole('button', { name: 'Close photos' }).click();
  await expect(visibleLabel(ramesh.page, 'Read')).toBeVisible();

  ramesh.expectNoDomErrors();
  suresh.expectNoDomErrors();
});
