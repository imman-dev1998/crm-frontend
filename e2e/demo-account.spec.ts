import { expect, test, type Page } from '@playwright/test';
import { auditAccessibility } from './audit-accessibility';

const signInTrigger = (page: Page) => page.getByRole('button', { name: 'Demo sign-in' });
const accountTrigger = (page: Page) =>
  page.getByRole('button', { name: 'Demo account: Jamie Lee' });
const accountPanel = (page: Page) => page.locator('#demo-account-panel');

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
  await expect(trigger).not.toHaveAttribute('aria-expanded');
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

  const form = page.locator('.sign-in-panel form');
  await expect(form.locator('.mat-form-field-animations-enabled')).toHaveCount(2);
  await email.fill('not-an-email');
  await password.fill('   ');
  await password.press('Enter');
  await expect(page.getByText('Enter a valid email.')).toBeVisible();
  await expect(page.getByText('Enter a nonblank dummy password.')).toBeVisible();
  const panel = await page.locator('.sign-in-panel').boundingBox();
  const art = await page.locator('.art-panel').boundingBox();
  expect(art!.y).toBeGreaterThanOrEqual(panel!.y + panel!.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  // Material fades in the validation errors; audit the settled text contrast.
  const errorMessages = form.locator('.mat-mdc-form-field-error-wrapper');
  await expect(errorMessages).toHaveCount(2);
  for (const message of await errorMessages.all()) {
    await expect(message).toHaveCSS('opacity', '1');
  }
  await auditAccessibility(page);

  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/contacts$/);
  await expect(trigger).toBeFocused();
});

test('desktop artwork sits beside the form and direct entry falls back to Overview', async ({
  page,
}) => {
  await page.goto('/demo-sign-in');
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeFocused();
  const panel = await page.locator('.sign-in-panel').boundingBox();
  const art = await page.locator('.art-panel').boundingBox();
  expect(panel!.x).toBeGreaterThanOrEqual(art!.x + art!.width);
  expect(art!.y).toBe(panel!.y);
  await auditAccessibility(page);
  await page.getByRole('button', { name: 'Continue without signing in' }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await expect(signInTrigger(page)).toBeFocused();
});

test('sign-in stacks at 760px and keeps the two panels side by side at 761px', async ({ page }) => {
  await page.setViewportSize({ width: 761, height: 900 });
  await page.goto('/demo-sign-in');
  const form = page.getByRole('region', { name: 'Demo sign-in' });
  const art = page.locator('.art-panel');
  await expect(form).toBeVisible();
  const desktopForm = (await form.boundingBox())!;
  const desktopArt = (await art.boundingBox())!;
  expect(desktopForm.x).toBeGreaterThanOrEqual(desktopArt.x + desktopArt.width);
  expect(desktopForm.y).toBe(desktopArt.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(761);

  await page.setViewportSize({ width: 760, height: 900 });
  const stackedForm = (await form.boundingBox())!;
  const stackedArt = (await art.boundingBox())!;
  expect(stackedArt.y).toBeGreaterThanOrEqual(stackedForm.y + stackedForm.height);
  expect(stackedArt.x).toBe(stackedForm.x);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(760);
});

test('demo sign-in stays operable with the Assistant overlay open', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'AI Assistant', exact: true }).click();
  const assistant = page.getByRole('complementary', { name: 'AI Assistant' });
  const main = page.locator('main');
  await expect(assistant).toBeVisible();
  await expect(main).toHaveAttribute('inert', '');

  await signInTrigger(page).click();
  await expect(page).toHaveURL(/\/demo-sign-in$/);
  await expect(assistant).toBeHidden();
  await expect(main).not.toHaveAttribute('inert');
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/contacts$/);
  await expect(signInTrigger(page)).toBeFocused();
  await expect(assistant).toBeVisible();
  await expect(main).toHaveAttribute('inert', '');

  await page.keyboard.press('Enter');
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeFocused();
  await enterDemoValues(page);
  await page.getByLabel('Dummy password').press('Enter');
  await expect(page).toHaveURL(/\/overview$/);
  await expect(accountTrigger(page)).toBeFocused();
  await expect(assistant).toBeVisible();
  await expect(main).toHaveAttribute('inert', '');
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

test('mobile account dropdown stays in the viewport and restores focus on Escape', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/reports');
  await signInTrigger(page).click();
  await enterDemoValues(page);
  await page.getByLabel('Dummy password').press('Enter');

  const trigger = accountTrigger(page);
  const panel = accountPanel(page);
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Enter');
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(panel).toBeInViewport({ ratio: 1 });
  const avatarBounds = await trigger.boundingBox();
  const panelBounds = await panel.boundingBox();
  expect(panelBounds!.y).toBeGreaterThanOrEqual(avatarBounds!.y + avatarBounds!.height);
  await expect(panel.getByText('Jamie Lee', { exact: true })).toBeVisible();
  await expect(panel.getByText('jamie.lee@example.com', { exact: true })).toBeVisible();
  await expect(panel.getByRole('separator')).toBeVisible();

  await page.keyboard.press('Tab');
  await expect(panel.getByRole('button', { name: 'Log out' })).toBeFocused();
  await auditAccessibility(page);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger.and(page.locator(':focus-visible'))).toBeFocused();

  await page.keyboard.press('Space');
  await expect(panel).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(signInTrigger(page)).toBeFocused();
  await expect(page).toHaveURL(/\/overview$/);
});

test('desktop account disclosure leaves the open assistant controls unobstructed', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/reports');
  await signInTrigger(page).click();
  await enterDemoValues(page);
  await page.getByLabel('Dummy password').press('Enter');

  const trigger = accountTrigger(page);
  await expect(trigger).toBeFocused();
  const humanMode = page.getByRole('button', { name: 'Human', exact: true });
  await expect(humanMode).toBeVisible();
  await trigger.press('Enter');
  const panel = accountPanel(page);
  await expect(panel).toBeInViewport({ ratio: 1 });
  const panelBounds = await panel.boundingBox();
  const humanBounds = await humanMode.boundingBox();
  expect(panelBounds!.x + panelBounds!.width).toBeLessThanOrEqual(humanBounds!.x);
  await auditAccessibility(page);
});

test('tabbing out of the demo account in either direction preserves the next focus', async ({
  page,
}) => {
  await page.goto('/reports');
  await signInTrigger(page).click();
  await enterDemoValues(page);
  await page.getByLabel('Dummy password').press('Enter');

  const trigger = accountTrigger(page);
  const panel = accountPanel(page);
  const logout = panel.getByRole('button', { name: 'Log out' });
  await expect(trigger).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(panel).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(logout).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Open pipeline' })).toBeFocused();
  await expect(panel).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');

  await page.keyboard.press('Shift+Tab');
  await expect(trigger).toBeFocused();
  await page.keyboard.press('Space');
  await expect(panel).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(logout).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(trigger).toBeFocused();
  await expect(panel).toBeVisible();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('link', { name: /^Due activities:/ })).toBeFocused();
  await expect(panel).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');

  await trigger.click();
  await panel.getByText('jamie.lee@example.com').click();
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('sign-in opens Overview; logout and refresh preserve the module and saved CRM data', async ({ page }) => {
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
    await expect(page).toHaveURL(/\/overview$/);
    expect(await readStorage()).toEqual(before);
  }

  await signIn();
  const navigation = page.getByRole('navigation', { name: 'Workspace' });
  await navigation.getByRole('link', { name: 'Reports', exact: true }).click();
  await expect(page).toHaveURL(/\/reports$/);
  await expect(accountTrigger(page)).toBeVisible();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
  const trigger = accountTrigger(page);
  const account = accountPanel(page);
  await trigger.click();
  await expect(account).toBeVisible();
  const assistantToggle = page.getByRole('button', { name: 'AI Assistant', exact: true });
  await assistantToggle.click();
  await expect(account).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(assistantToggle).toBeFocused();

  await trigger.click();
  await account.getByRole('button', { name: 'Log out' }).click();
  await expect(signInTrigger(page)).toBeFocused();
  await expect(page).toHaveURL(/\/settings$/);
  expect(await readStorage()).toEqual(before);

  await signIn();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.reload();
  await expect(signInTrigger(page)).toBeVisible();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(preference).not.toBeChecked();
  expect(await readStorage()).toEqual(before);
});
