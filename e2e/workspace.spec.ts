import { expect, test } from '@playwright/test';
import { seedCrm } from '../src/app/data-access/fictional-seed';
import { MAX_AMOUNT_MINOR } from '../src/app/domain/money';
import { auditAccessibility } from './audit-accessibility';

test('opens Overview before Pipeline and keeps Leads selected after reload', async ({ page }) => {
  await page.goto('/');
  const navigation = page.getByRole('navigation', { name: 'Workspace' });
  const pipeline = navigation.getByRole('link', { name: 'Pipeline', exact: true });
  const leads = navigation.getByRole('link', { name: 'Leads', exact: true });

  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await expect(navigation.getByRole('link').first()).toHaveAccessibleName('Overview');
  await expect(navigation.getByRole('link').nth(1)).toHaveAccessibleName('Pipeline');
  await pipeline.click();
  await expect(page).toHaveURL(/\/pipeline$/);
  await expect(page.getByRole('heading', { name: 'Sales pipeline' })).toBeVisible();
  await expect(pipeline).toHaveAttribute('aria-current', 'page');

  await leads.click();
  await expect(page).toHaveURL(/\/leads$/);
  await expect(page.getByRole('heading', { name: 'Leads', exact: true })).toBeVisible();
  await expect(leads).toHaveAttribute('aria-current', 'page');
  await expect(pipeline).not.toHaveAttribute('aria-current', 'page');

  await page.reload();
  await expect(page).toHaveURL(/\/leads$/);
  await expect(page.getByRole('heading', { name: 'Leads', exact: true })).toBeVisible();
  await expect(leads).toHaveAttribute('aria-current', 'page');
});

test.describe('phone navigation', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('opens from the keyboard, closes on Escape, and restores focus', async ({ page }) => {
    await page.goto('/');
    const open = page.getByRole('button', { name: 'Open navigation' });
    const drawer = page.getByRole('dialog', { name: 'Workspace navigation' });

    await page.keyboard.press('Tab');
    await expect(open).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('button', { name: 'Close navigation' })).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(open).toHaveAttribute('aria-expanded', 'false');
    await expect(open).toBeFocused();

    await page.keyboard.press('Enter');
    await drawer.getByRole('link', { name: 'Leads', exact: true }).click();
    await expect(page).toHaveURL(/\/leads$/);
    await expect(drawer).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Leads', exact: true })).toBeVisible();
  });

  test('dismisses through the backdrop by pointer and keyboard and restores focus', async ({
    page,
  }) => {
    await page.goto('/pipeline');
    const open = page.getByRole('button', { name: 'Open navigation' });
    const drawer = page.getByRole('dialog', { name: 'Workspace navigation' });
    const backdrop = drawer.getByRole('button', { name: 'Dismiss navigation backdrop' });

    await open.click();
    await expect(open).toHaveAttribute('aria-expanded', 'true');
    await expect(drawer.getByRole('button', { name: 'Close navigation' })).toBeFocused();
    await auditAccessibility(page);
    await page.mouse.click(350, 400);
    await expect(drawer).toBeHidden();
    await expect(open).toHaveAttribute('aria-expanded', 'false');
    await expect(open).toBeFocused();

    await page.keyboard.press('Enter');
    await drawer.getByRole('link', { name: 'Settings' }).focus();
    await page.keyboard.press('Tab');
    await expect(backdrop).toBeFocused();
    await expect(backdrop).toHaveCSS('outline-style', 'solid');
    await page.keyboard.press('Enter');
    await expect(drawer).toBeHidden();
    await expect(open).toHaveAttribute('aria-expanded', 'false');
    await expect(open).toBeFocused();
    await expect(page).toHaveURL(/\/pipeline$/);
  });
});

test('toggles the assistant and restores focus when closed from the panel', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'AI Assistant' });
  const panel = page.getByRole('complementary', { name: 'AI Assistant' });

  await expect(panel).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');

  await toggle.press('Enter');
  await expect(panel).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  await toggle.press('Enter');
  await expect(panel).toBeVisible();
  await panel.getByRole('button', { name: 'Close assistant' }).press('Enter');
  await expect(panel).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
});

test('renders the Relay theme on the shell, controls, and Material overlay', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/pipeline');
  const pipeline = page.getByRole('link', { name: 'Pipeline', exact: true });
  const search = page.getByRole('searchbox');
  const create = page.getByRole('button', { name: 'New opportunity' });

  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(245, 244, 243)');
  await expect(pipeline).toHaveCSS('background-color', 'rgb(112, 86, 104)');
  expect(
    await pipeline.evaluate((link) => getComputedStyle(link, '::before').borderInlineStartWidth),
  ).toBe('3px');
  await expect(create).toHaveCSS('background-color', 'rgb(117, 84, 109)');
  await expect(create).toHaveCSS('font-size', '13px');
  await expect(page.locator('.search')).toHaveCSS('border-color', 'rgb(117, 111, 115)');
  await search.focus();
  await expect(page.locator('.search')).toHaveCSS('outline-color', 'rgb(16, 99, 94)');
  await auditAccessibility(page);

  await create.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'New opportunity' });
  const title = dialog.getByRole('heading', { name: 'New opportunity' });
  await expect(title).toHaveCSS('background-color', 'rgb(117, 84, 109)');
  await expect(title).toHaveCSS('color', 'rgb(255, 255, 255)');
  // Material performs autofocus after the opening transition.
  await expect(dialog.getByRole('textbox', { name: 'Opportunity title' })).toBeFocused();
  await auditAccessibility(page);
  await page.keyboard.press('Escape');
  await expect(create).toBeFocused();
  await expect(create).toHaveCSS('outline-width', '2px');
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(create).toHaveCSS('outline-style', 'solid');
});

test('keeps CRM shell breakpoints and avoids page-level horizontal overflow', async ({ page }) => {
  for (const width of [
    1920, 1440, 1351, 1350, 1280, 1279, 1181, 1180, 1024, 801, 800, 768, 521, 520, 390, 320,
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/pipeline');
    await expect(page.getByRole('heading', { name: 'Sales pipeline' })).toBeVisible();
    const assistant = page.getByRole('complementary', { name: 'AI Assistant' });
    const toggle = page.getByRole('button', { name: 'AI Assistant' });
    const menu = page.getByRole('button', { name: 'Open navigation' });
    await expect(toggle).toHaveAttribute('aria-expanded', String(width >= 1280));
    if (width < 1280) await toggle.click();
    await expect(assistant).toHaveCSS('position', width <= 1180 ? 'fixed' : 'sticky');
    if (width <= 520) {
      await expect(menu).toBeVisible();
      await expect(assistant).toHaveCSS('width', `${width}px`);
    } else {
      await expect(menu).toBeHidden();
      const sidebarWidth = width <= 800 ? 65 : width <= 1350 ? 185 : 205;
      await expect(page.locator('.sidebar')).toHaveCSS('width', `${sidebarWidth}px`);
    }
    expect(await page.locator('html').evaluate((root) => root.scrollWidth)).toBe(width);
  }
});

test('long names and large amounts stay inside Pipeline cards and dialogs', async ({ page }) => {
  const longName = 'UnbrokenOpportunity'.repeat(7);
  const data = seedCrm('2026-01-15', 'PHP');
  const [first, ...rest] = data.opportunities;
  await page.addInitScript(
    (snapshot) => localStorage.setItem('relay-crm-angular-v1', JSON.stringify(snapshot)),
    {
      ...data,
      version: 1,
      opportunities: [{ ...first, title: longName, valueMinor: MAX_AMOUNT_MINOR }, ...rest],
    },
  );

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/pipeline');
    await page.getByRole('searchbox', { name: 'Search opportunities' }).fill(longName);
    const card = page.locator('.deal-card');
    await expect(card.getByRole('button', { name: longName })).toBeVisible();
    await expect(card).toContainText('PHP 999,999,999.99');
    expect(await card.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(
      await card.evaluate((element) => element.clientWidth),
    );
    await card.getByRole('button', { name: longName }).press('Enter');
    const dialog = page.getByRole('dialog', { name: new RegExp(longName) });
    await expect(dialog).toContainText('PHP 999,999,999.99');
    expect(await page.locator('html').evaluate((root) => root.scrollWidth)).toBe(width);
    await page.keyboard.press('Escape');
    await expect(card.getByRole('button', { name: longName })).toBeFocused();
  }
});
