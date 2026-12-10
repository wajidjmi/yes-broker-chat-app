import { expect, test } from '@playwright/test';
import { openTab, sendMessage, signUp, visible, visibleLabel } from './helpers';

/** Chat gateway (:4001) tak naya connection nahi banne do — jaise basement / lift mein net gaya */
const CHAT_SERVER = /:4001\//;

test('chat server tak net nahi → message bhejo → app band karke kholo → message bacha, net aate hi pahunch gaya', async ({
  browser,
}) => {
  const ramesh = await signUp(browser, 'Ramesh Broker');
  const suresh = await signUp(browser, 'Suresh Owner');
  await openTab(ramesh.page, 'Chats');
  await ramesh.page.getByRole('button', { name: 'New chat' }).click();
  await ramesh.page.getByLabel('Phone number').fill(suresh.phone);
  await ramesh.page.getByRole('button', { name: 'Start chat' }).click();
  await expect(visibleLabel(ramesh.page, 'Type a message')).toBeVisible();

  // ---- Net gaya (sirf chat server; page reload karna hai isliye baaki chalne do) ----
  let netDown = true;
  await ramesh.page.routeWebSocket(CHAT_SERVER, (ws) => {
    if (netDown) ws.close();
    else ws.connectToServer();
  });
  await ramesh.page.reload();
  await expect(visible(ramesh.page, /^Connecting…/)).toBeVisible();

  const text = 'Basement se bheja: 3BHK ka final rate?';
  await sendMessage(ramesh.page, text);
  await expect(visible(ramesh.page, text)).toBeVisible();
  await expect(visibleLabel(ramesh.page, 'Sending')).toBeVisible(); // 🕓

  // ---- "App band karke kholi" — memory khaali, message phone (localStorage) se wapas ----
  await ramesh.page.reload();
  await expect(visible(ramesh.page, text)).toBeVisible();
  await expect(visibleLabel(ramesh.page, 'Sending')).toBeVisible();

  // ---- Net wapas → apne aap chala gaya, ek hi baar ----
  netDown = false;
  await expect(visibleLabel(ramesh.page, 'Delivered')).toBeVisible({ timeout: 30_000 });
  await openTab(suresh.page, 'Chats');
  await suresh.page.getByRole('button', { name: /Chat with Ramesh Broker, 1 unread/ }).click();
  await expect(visible(suresh.page, text)).toBeVisible();
  await expect(suresh.page.getByText(text).filter({ visible: true })).toHaveCount(1);

  // Pending list khaali — agli baar app khole to dobara nahi jaata
  const left = await ramesh.page.evaluate(() =>
    Object.keys(localStorage).filter((k) => k.startsWith('yes-broker:outbox:')),
  );
  expect(left).toEqual([]);

  ramesh.expectNoDomErrors();
  suresh.expectNoDomErrors();
});
