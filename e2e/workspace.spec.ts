import { expect, test } from '@playwright/test';

test('opens Pipeline by default and keeps Leads selected after reload', async ({ page }) => {
  await page.goto('/');
  const navigation = page.getByRole('navigation', { name: 'Workspace' });
  const pipeline = navigation.getByRole('link', { name: 'Pipeline', exact: true });
  const leads = navigation.getByRole('link', { name: 'Leads', exact: true });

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
