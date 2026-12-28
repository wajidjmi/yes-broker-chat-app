import { expect, test } from '@playwright/test';
import { openTab, sendMessage as send, signUp, visible, visibleLabel } from './helpers';

test('do brokers ke beech real-time chat: message, ticks, typing, reply', async ({ browser }) => {
  const ramesh = await signUp(browser, 'Ramesh Broker');
  const suresh = await signUp(browser, 'Suresh Owner');
  await openTab(ramesh.page, 'Chats');
  await openTab(suresh.page, 'Chats');

  // Ramesh, Suresh ke number se chat shuru karta hai
  await ramesh.page.getByRole('button', { name: 'New chat' }).click();
  await ramesh.page.getByLabel('Phone number').fill(suresh.phone);
  await ramesh.page.getByRole('button', { name: 'Start chat' }).click();
  await expect(visible(ramesh.page, 'Suresh Owner')).toBeVisible();
  await expect(visibleLabel(ramesh.page, 'Type a message')).toBeVisible();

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
  await visibleLabel(suresh.page, 'Type a message').fill('Haan');
  await expect(visible(ramesh.page, 'typing…')).toBeVisible();

  await suresh.page
    .getByRole('button', { name: 'Send', exact: true })
    .filter({ visible: true })
    .click();
  await send(suresh.page, 'Kal 11 baje site visit kar lo');
  await expect(visible(ramesh.page, 'Kal 11 baje site visit kar lo')).toBeVisible();
  await expect(visible(ramesh.page, 'online')).toBeVisible();

  await ramesh.page.screenshot({ path: 'e2e/.results/ramesh-chat.png' });
  await suresh.page.screenshot({ path: 'e2e/.results/suresh-chat.png' });

  // Refresh ke baad bhi poori chat wapas (server se)
  await suresh.page.reload();
  await expect(visible(suresh.page, '3BHK Sector 45 abhi available hai?')).toBeVisible();
  await expect(visible(suresh.page, 'Kal 11 baje site visit kar lo')).toBeVisible();
  ramesh.expectNoDomErrors();
  suresh.expectNoDomErrors();
});
