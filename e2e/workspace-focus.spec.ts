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

for (const width of [520, 521, 530, 550, 560, 800, 801]) {
  test(`signed-out Contacts keeps shell controls readable at ${width} CSS px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/contacts');
    await expect(page.getByRole('heading', { name: 'Contacts', exact: true })).toBeVisible();

    const header = page.getByRole('banner');
    const menu = header.getByRole('button', { name: 'Open navigation' });
    const assistant = header.getByRole('button', { name: 'AI Assistant' });
    const due = header.getByRole('link', { name: /^Due activities:/ });
    const account = header.getByRole('button', { name: 'Demo sign-in' });
    const navigation = page.getByRole('navigation', { name: 'Workspace' });
    const breadcrumb = header.locator('.breadcrumb');
    await expect(breadcrumb.locator('strong')).toHaveText('Contacts');

    if (width === 520) {
      await expect(navigation).toBeHidden();
      await tabTo(page, menu);
      await expectVisibleFocus(menu);
    } else {
      await expect(menu).toBeHidden();
      const contacts = navigation.getByRole('link', { name: 'Contacts', exact: true });
      await expect(contacts).toHaveAttribute('aria-current', 'page');
      await expect(contacts.locator('.nav-label')).toHaveCSS(
        'display',
        width <= 800 ? 'none' : 'block',
      );
      await tabTo(page, contacts);
      await expectVisibleFocus(contacts);
    }

    const breadcrumbRight = await breadcrumb.evaluate(
      (element) => element.getBoundingClientRect().right,
    );
    const labels = width === 520 ? ['strong'] : ['.breadcrumb-prefix', 'strong'];
    for (const selector of labels) {
      const textRight = await breadcrumb.locator(selector).evaluate((element) => {
        const text = document.createRange();
        text.selectNodeContents(element);
        return text.getBoundingClientRect().right;
      });
      expect(textRight, `unclipped breadcrumb text: ${selector}`).toBeLessThanOrEqual(
        breadcrumbRight,
      );
    }

    for (const control of [assistant, due, account]) {
      await tabTo(page, control);
      await expectVisibleFocus(control);
    }

    const table = page.getByRole('region', { name: 'Contact list' });
    await expect(table.getByRole('table', { name: 'Contacts' })).toBeVisible();
    expect(await table.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
    expect(await page.locator('html').evaluate((root) => root.scrollWidth)).toBe(width);

    if (width === 521) await auditAccessibility(page);
  });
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
