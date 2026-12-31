import { expect, test, type Locator, type Page } from '@playwright/test';
import { auditAccessibility } from './audit-accessibility';

async function tabTo(page: Page, target: Locator, key: 'Tab' | 'Shift+Tab' = 'Tab') {
  for (let step = 0; step < 80; step++) {
    await page.keyboard.press(key);
    if (await target.evaluate((element) => element === element.ownerDocument.activeElement)) return;
  }
  throw new Error(`Could not reach ${target} with ${key}`);
}

async function expectVisibleFocus(target: Locator) {
  await expect(target).toBeFocused();
  await expect(target).toHaveCSS('outline-style', 'solid');
  await expect
    .poll(() =>
      target.evaluate((element) => {
        const document = element.ownerDocument;
        const { left, right, top, bottom } = element.getBoundingClientRect();
        const region = element.parentElement?.closest('.scroll-region')?.getBoundingClientRect();
        const edge = 3;
        const centerX = (left + right) / 2;
        const centerY = (top + bottom) / 2;
        const points = [
          [centerX, top + 1],
          [centerX, bottom - 1],
          [left + 1, centerY],
          [right - 1, centerY],
        ];
        return (
          element.matches(':focus-visible') &&
          (!region || (left - edge >= region.left && right + edge <= region.right)) &&
          points.every(([x, y]) => element.contains(document.elementFromPoint(x, y)))
        );
      }),
    )
    .toBe(true);
}

async function checkRecordAction(page: Page, action: Locator) {
  await tabTo(page, action);
  await expectVisibleFocus(action);
  await page.keyboard.press('Tab');
  await tabTo(page, action, 'Shift+Tab');
  await expectVisibleFocus(action);
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expectVisibleFocus(action);
}

for (const width of [320, 768, 1440]) {
  test(`workspace keyboard focus stays visible at ${width} CSS px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/pipeline');
    const toggle = page.getByRole('button', { name: 'AI Assistant', exact: true });
    const close = page.getByRole('button', { name: 'Close assistant' });
    const account = page.getByRole('button', { name: 'Demo sign-in' });
    const create = page.getByRole('button', { name: 'New opportunity' });
    const laneAction = page.getByRole('button', { name: 'Add opportunity in Won' });
    const list = page.getByRole('button', { name: 'List', exact: true });
    const firstEdit = page.getByRole('button', { name: /^Edit opportunity / }).first();
    const overlay = width < 1440;

    if (overlay) {
      await tabTo(page, toggle);
      await page.keyboard.press('Enter');
    }
    await tabTo(page, account);
    await page.keyboard.press('Tab');
    await expectVisibleFocus(overlay ? close : create);
    await page.keyboard.press('Shift+Tab');
    await expectVisibleFocus(account);
    await auditAccessibility(page);

    if (overlay) {
      await page.keyboard.press('Tab');
      await page.keyboard.press('Escape');
      await expectVisibleFocus(toggle);
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    }

    await checkRecordAction(page, laneAction);
    await tabTo(page, list, 'Shift+Tab');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('table', { name: 'Opportunities' })).toBeVisible();
    await checkRecordAction(page, firstEdit);

    if (!overlay) {
      await tabTo(page, close);
      await page.keyboard.press('Escape');
      await expectVisibleFocus(toggle);
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await checkRecordAction(page, firstEdit);
    }
  });
}
