import { expect, test, type Page } from '@playwright/test';
import { buildMapHtml, type MapConfig } from '../src/components/map/map-html';

// Map ka HTML seedha browser mein (backend nahi chahiye) — Leaflet + tiles CDN se aate hain, isliye internet chahiye

async function openMap(page: Page, config: MapConfig) {
  const events: unknown[] = [];
  await page.exposeFunction('captureMapEvent', (m: string) => events.push(JSON.parse(m)));
  // Phone ka WebView bridge jaisa (setContent pe addInitScript nahi chalta, isliye HTML mein hi)
  const bridge =
    '<script>window.ReactNativeWebView={postMessage:function(s){window.captureMapEvent(s)}}</script>';
  // Asli app jaisa: page ka ek https address (WebView baseUrl / web app) — OSM tiles ko Referer chahiye
  await page.route('https://app.yesbroker.test/map', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: buildMapHtml(config).replace('<head>', `<head>${bridge}`),
    }),
  );
  await page.goto('https://app.yesbroker.test/map');
  await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible({ timeout: 20_000 });
  return events;
}

test('Home map: price pins, tap = us listing ka id', async ({ page }) => {
  const events = await openMap(page, {
    center: { lat: 28.44, lng: 77.06 },
    pins: [
      { id: 'a', lat: 28.44, lng: 77.06, label: '₹1.95 Cr', title: '3 BHK Flat, ₹1.95 Cr' },
      { id: 'b', lat: 28.46, lng: 77.08, label: '₹45k/mo', title: 'House, ₹45,000/month' },
    ],
  });
  await expect(page.getByText('₹1.95 Cr')).toBeVisible();
  await page.getByTitle('House, ₹45,000/month').click();
  await expect.poll(() => events).toContainEqual({ source: 'yb-map', type: 'pin', id: 'b' });
  await page.screenshot({ path: 'e2e/.results/map-pins.png' });
});

test('Post wizard map: tap / drag = pin nayi jagah, lat/lng wapas', async ({ page }) => {
  const events = await openMap(page, {
    center: { lat: 28.44, lng: 77.06 },
    zoom: 15,
    draggable: true,
  });
  const pin = page.getByTitle('Property pin — drag to the exact spot');
  await expect(pin).toBeVisible();
  await page.mouse.click(60, 60);
  await expect
    .poll(() => events.find((e) => (e as { type: string }).type === 'move'))
    .toMatchObject({ type: 'move', lat: expect.any(Number), lng: expect.any(Number) });
  const moved = events.find((e) => (e as { type: string }).type === 'move') as {
    lat: number;
    lng: number;
  };
  // Upar-left tap kiya → center se uttar-pashchim
  expect(moved.lat).toBeGreaterThan(28.44);
  expect(moved.lng).toBeLessThan(77.06);
});
