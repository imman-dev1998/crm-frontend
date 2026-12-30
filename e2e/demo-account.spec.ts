import { expect, test, type Page } from '@playwright/test';
import { auditAccessibility } from './audit-accessibility';

const signInTrigger = (page: Page) => page.getByRole('button', { name: 'Demo sign-in' });
const accountTrigger = (page: Page) =>
  page.getByRole('button', { name: 'Demo account: Jamie Lee' });

async function enterDemoValues(page: Page) {
  await page.getByRole('textbox', { name: 'Email' }).fill('fictional@example.test');
  await page.getByLabel('Dummy password').fill('dummy');
}

test('mobile form comes first, supports keyboard navigation, and shows validation errors', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/contacts');
  const trigger = signInTrigger(page);
  await expect(trigger).toBeInViewport();
  await expect(trigger).not.toHaveAttribute('aria-haspopup', 'dialog');
  await page.getByRole('link', { name: /^Due activities:/ }).focus();
  await page.keyboard.press('Tab');
  await expect(trigger.and(page.locator(':focus-visible'))).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/\/demo-sign-in$/);
  await expect(page.getByRole('heading', { name: 'Demo sign-in' })).toBeVisible();
  await expect(page.getByRole('banner')).toBeHidden();
  const email = page.getByRole('textbox', { name: 'Email' });
  const password = page.getByLabel('Dummy password');
  await expect(email).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(password).toBeFocused();

  await email.fill('not-an-email');
  await password.fill('   ');
  await password.press('Enter');
  await expect(page.getByText('Enter a valid email.')).toBeVisible();
  await expect(page.getByText('Enter a nonblank dummy password.')).toBeVisible();
  const panel = await page.locator('.sign-in-panel').boundingBox();
  const art = await page.locator('.art-panel').boundingBox();
  expect(art!.y).toBeGreaterThanOrEqual(panel!.y + panel!.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await auditAccessibility(page);

  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/contacts$/);
  await expect(trigger).toBeFocused();
});

test('desktop artwork sits beside the form and direct entry falls back to Pipeline', async ({
  page,
}) => {
  await page.goto('/demo-sign-in');
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeFocused();
  const panel = await page.locator('.sign-in-panel').boundingBox();
  const art = await page.locator('.art-panel').boundingBox();
  expect(art!.x).toBeGreaterThanOrEqual(panel!.x + panel!.width);
  expect(art!.y).toBe(panel!.y);
  await auditAccessibility(page);
  await page.getByRole('button', { name: 'Continue without signing in' }).click();
  await expect(page).toHaveURL(/\/pipeline$/);
  await expect(signInTrigger(page)).toBeFocused();
});

for (const { exit, fromButton } of [
  { exit: 'Cancel' },
  { exit: 'Continue without signing in' },
  { exit: 'Escape' },
  { exit: 'Escape', fromButton: true },
]) {
  const action = fromButton ? 'Escape after button activation' : exit;
  test(`${action} during loading returns unsigned and discards the form`, async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 0, 15, 12) });
    await page.goto('/reports');
    const trigger = signInTrigger(page);
    await trigger.click();
    const email = page.getByRole('textbox', { name: 'Email' });
    const password = page.getByLabel('Dummy password');
    await expect(email).toBeFocused();
    await enterDemoValues(page);
    const submit = page.getByRole('button', { name: 'Sign in', exact: true });
    if (fromButton) {
      await page.keyboard.press('Tab');
      await expect(submit).toBeFocused();
    }
    await page.clock.pauseAt(new Date(2026, 0, 15, 12, 1));
    await page.keyboard.press('Enter');
    await page.clock.runFor(100);
    await expect(page.getByRole('status')).toHaveText('Signing in to the demo…');
    await expect(submit).toBeDisabled();
    const loadingFocus = (fromButton ? submit : password).and(page.locator(':focus-visible'));
    await expect(loadingFocus).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(loadingFocus).toBeFocused();
    if (exit === 'Escape') {
      await page.keyboard.press('Escape');
    } else {
      await page.getByRole('button', { name: exit, exact: true }).click();
    }
    await page.clock.runFor(1000);
    await expect(page).toHaveURL(/\/reports$/);
    await expect(accountTrigger(page)).toHaveCount(0);
    await expect(trigger).toBeFocused();
    if (exit === 'Escape') {
      await expect(trigger.and(page.locator(':focus-visible'))).toBeFocused();
    }
    await page.clock.resume();

    await trigger.click();
    await expect(email).toHaveValue('');
    await expect(password).toHaveValue('');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(trigger).toBeFocused();
  });
}

for (const dismissal of ['Escape', 'Cancel'] as const) {
  test(`${dismissal} cannot replace logout during the exit animation`, async ({ page }) => {
    const start = new Date(2026, 0, 15, 12);
    await page.clock.install({ time: start });
    await page.goto('/reports');
    await signInTrigger(page).click();
    await enterDemoValues(page);
    await page.getByLabel('Dummy password').press('Enter');
    await expect(accountTrigger(page)).toBeFocused();
    await accountTrigger(page).click();

    const account = page.getByRole('dialog', { name: 'Demo account' });
    const cancel = account.getByRole('button', { name: 'Cancel' });
    await expect(cancel).toBeFocused();
    await page.clock.pauseAt(new Date(start.getTime() + 60_000));
    await account.getByRole('button', { name: 'Log out' }).press('Enter');
    await page.clock.runFor(20);
    await expect(account).toHaveClass(/\bmdc-dialog--closing\b/);

    if (dismissal === 'Escape') {
      await page.keyboard.press('Escape');
    } else {
      await cancel.press('Enter');
    }
    await page.clock.runFor(1000);
    await expect(account).toBeHidden();
    await expect(signInTrigger(page)).toBeFocused();
    await expect(page).toHaveURL(/\/reports$/);
  });
}

test('sign-in, logout, and refresh preserve the module and saved CRM data', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('demo-test-fixture')) {
      localStorage.setItem('relay-crm-v1', 'prototype fixture');
      sessionStorage.setItem('demo-test-fixture', 'true');
    }
  });
  await page.goto('/settings');
  const preference = page.getByRole('checkbox', { name: 'Automatic stage probability' });
  await preference.uncheck();
  const readStorage = () =>
    page.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage } }));
  const before = await readStorage();
  expect(before.local['relay-crm-angular-v1']).toContain('"version":1');
  expect(before.local['relay-crm-v1']).toBe('prototype fixture');

  async function signIn() {
    await signInTrigger(page).click();
    await enterDemoValues(page);
    await page.getByLabel('Dummy password').press('Enter');
    await expect(accountTrigger(page)).toBeFocused();
    await expect(page).toHaveURL(/\/settings$/);
    expect(await readStorage()).toEqual(before);
  }

  await signIn();
  await page.getByRole('link', { name: 'Reports', exact: true }).click();
  await expect(page).toHaveURL(/\/reports$/);
  await expect(accountTrigger(page)).toBeVisible();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await accountTrigger(page).press('Space');
  const account = page.getByRole('dialog', { name: 'Demo account' });
  await expect(account.getByText('Signed in as Jamie Lee for this demo.')).toBeVisible();
  await account.getByRole('button', { name: 'Log out' }).click();
  await expect(signInTrigger(page)).toBeFocused();
  await expect(page).toHaveURL(/\/settings$/);
  expect(await readStorage()).toEqual(before);

  await signIn();
  await page.reload();
  await expect(signInTrigger(page)).toBeVisible();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(preference).not.toBeChecked();
  expect(await readStorage()).toEqual(before);
});
