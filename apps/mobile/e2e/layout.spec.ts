import { expect, test, type Page } from '@playwright/test';
import { button, openTab, signUp, visible, visibleLabel } from './helpers';

// Har screen size pe: koi button ka text kata nahi, page side mein scroll nahi, badi screen pe content column
const SCREENS = [
  { name: 'phone (small)', width: 360, height: 740 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'desktop', width: 1440, height: 900 },
];

/** Dikhne wale buttons jinka text andar fit nahi (kata hua), aur page ki horizontal scroll */
async function layoutProblems(page: Page) {
  return page.evaluate(() => {
    const problems: string[] = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > doc.clientWidth + 1)
      problems.push(`page scrolls sideways (${doc.scrollWidth}px)`);
    for (const el of document.querySelectorAll<HTMLElement>('[role="button"], button')) {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (!r.width || !r.height || style.visibility === 'hidden') continue;
      // Rang wale (pill) buttons mein text ke dono taraf jagah chahiye — warna gol kone text kaat dete hain
      const filled =
        style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.backgroundColor !== 'transparent';
      const inset = filled ? 8 : -1;
      for (const t of el.querySelectorAll<HTMLElement>('div[dir="auto"]')) {
        const tr = t.getBoundingClientRect();
        if (!tr.width || !t.innerText.trim()) continue;
        if (tr.left - r.left < inset || r.right - tr.right < inset)
          problems.push(`text too close to / outside button edge: "${el.innerText.trim()}"`);
      }
    }
    return [...new Set(problems)];
  });
}

for (const s of SCREENS) {
  test(`layout theek hai: ${s.name} (${s.width}px)`, async ({ browser }) => {
    const user = await signUp(browser, 'Layout Tester');
    const { page } = user;
    await page.setViewportSize({ width: s.width, height: s.height });

    // Home (khaali category → empty state ka button)
    await page
      .getByRole('tab', { name: 'Shop', exact: true })
      .filter({ visible: true })
      .first()
      .click();
    await page.waitForTimeout(500);
    expect(await layoutProblems(page), 'home').toEqual([]);
    const column = await visibleLabel(page, 'Search listings').evaluate(
      (el) => el.closest('[data-testid="app-column"]')?.getBoundingClientRect().width ?? 0,
    );
    expect(column).toBeLessThanOrEqual(720);

    // Search: koi result nahi → "Clear search & filters"
    await openTab(page, 'Search');
    await visibleLabel(page, 'Search properties').fill('zzzz-no-such-place');
    await expect(visible(page, 'No properties match your search')).toBeVisible();
    expect(await layoutProblems(page), 'search empty').toEqual([]);

    // Post wizard: error field ke theek neeche
    await openTab(page, 'Home');
    await page
      .getByRole('button', { name: 'Post property' })
      .filter({ visible: true })
      .first()
      .click();
    await page.getByRole('checkbox', { name: 'Sale', exact: true }).click();
    await page.getByRole('checkbox', { name: 'Flat', exact: true }).click();
    await button(page, 'Next').click();
    await page.getByRole('radio', { name: '3', exact: true }).click();
    await button(page, 'Next').click();
    const area = visibleLabel(page, 'Area');
    const error = page
      .getByRole('alert')
      .filter({ hasText: 'Enter the area' })
      .filter({ visible: true });
    await expect(error).toBeVisible();
    const [a, e] = [await area.boundingBox(), await error.boundingBox()];
    expect(e!.y - (a!.y + a!.height), 'error input ke theek neeche').toBeLessThan(24);
    expect(await layoutProblems(page), 'post wizard').toEqual([]);
    await page.screenshot({ path: `e2e/.results/layout-${s.width}.png` });

    user.expectNoDomErrors();
  });
}
