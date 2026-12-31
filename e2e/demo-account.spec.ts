import { expect, test, type Page } from '@playwright/test';
import { seedCrm } from '../src/app/data-access/fictional-seed';
import type { CrmData } from '../src/app/domain/crm';
import { auditAccessibility } from './audit-accessibility';

const angularKey = 'relay-crm-angular-v1';
const prototypeKeys = ['relay-crm-v1', 'relay.crm.erp.prototype.v1'];
const date = '2027-01-01';
const signInTrigger = (page: Page) => page.getByRole('button', { name: 'Demo sign-in' });
const account = (page: Page) => page.getByRole('button', { name: /^Demo account: / });
const panel = (page: Page) => page.locator('#demo-account-panel');
const workspace = (page: Page) => page.getByRole('navigation', { name: 'Workspace' });
const selectPersona = (page: Page) => page.getByRole('combobox', { name: 'Demo persona' });

async function signIn(page: Page, persona = 'representative') {
  await signInTrigger(page).click();
  await selectPersona(page).selectOption(persona);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(account(page)).toBeFocused();
}

async function switchPersona(page: Page, persona: string) {
  await account(page).click();
  await panel(page).getByRole('combobox').selectOption(persona);
  await panel(page).getByRole('button', { name: 'Switch persona' }).click();
  await expect(account(page)).toBeFocused();
  await expect(panel(page)).toBeHidden();
}

async function installSnapshot(page: Page, raw: string) {
  await page.addInitScript(
    ({ key, prototypes, snapshot }) => {
      if (localStorage.getItem(key) === null) {
        localStorage.setItem(key, snapshot);
        for (const prototype of prototypes) localStorage.setItem(prototype, 'untouched prototype');
      }
      const setItem = Storage.prototype.setItem;
      const writes: string[] = [];
      Reflect.set(window, 'personaStorageWrites', writes);
      Storage.prototype.setItem = function (name, value) {
        writes.push(name);
        return setItem.call(this, name, value);
      };
    },
    { key: angularKey, prototypes: prototypeKeys, snapshot: raw },
  );
}

test('optional sign-in is credential-free, keyboard accessible, and responsive', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/contacts');
  const trigger = signInTrigger(page);
  await page.getByRole('link', { name: /^Due activities:/ }).focus();
  await page.keyboard.press('Tab');
  await expect(trigger.and(page.locator(':focus-visible'))).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/demo-sign-in$/);
  await expect(page.getByRole('banner')).toBeHidden();
  await expect(selectPersona(page)).toBeFocused();
  await expect(selectPersona(page).locator('option')).toHaveCount(5);
  await expect(page.locator('input[type=password], input[type=email]')).toHaveCount(0);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await auditAccessibility(page);
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/contacts$/);
  await expect(trigger).toBeFocused();
  for (const action of ['Cancel', 'Continue without signing in']) {
    await trigger.click();
    await page.getByRole('button', { name: action, exact: true }).click();
    await expect(page).toHaveURL(/\/contacts$/);
    await expect(trigger).toBeFocused();
  }

  for (const width of [761, 760]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/demo-sign-in');
    const form = (await page.locator('.sign-in-panel').boundingBox())!;
    const art = (await page.locator('.art-panel').boundingBox())!;
    if (width === 761) expect(form.x).toBeGreaterThanOrEqual(art.x + art.width);
    else expect(art.y).toBeGreaterThanOrEqual(form.y + form.height);
  }

  await page.getByRole('button', { name: 'Continue without signing in' }).click();
  await expect(page).toHaveURL(/\/overview$/);
});

test('account disclosure resets unconfirmed selections and preserves keyboard and pointer focus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/reports');
  await signIn(page);
  await expect(page).toHaveURL(/\/overview$/);
  const trigger = account(page);
  await trigger.press('Enter');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(panel(page)).toBeInViewport({ ratio: 1 });
  const selector = panel(page).getByRole('combobox');
  await page.keyboard.press('Tab');
  await expect(selector).toBeFocused();
  await selector.selectOption('manager');
  await expect(trigger).toHaveAccessibleName('Demo account: Jamie Lee');
  await page.keyboard.press('Tab');
  const confirm = panel(page).getByRole('button', { name: 'Switch persona' });
  await expect(confirm).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel(page)).toBeHidden();
  await expect(trigger.and(page.locator(':focus-visible'))).toBeFocused();

  await page.keyboard.press('Space');
  await expect(selector).toHaveValue('representative');
  await auditAccessibility(page);
  await page.keyboard.press('Tab');
  await selector.selectOption('team-lead');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(account(page)).toHaveAccessibleName('Demo account: Rina Cruz');
  await expect(account(page)).toBeFocused();
  await expect(page).toHaveURL(/\/overview$/);
  await account(page).press('Space');
  await expect(selector).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(selector).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(confirm).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(panel(page).getByRole('button', { name: 'Log out' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Open pipeline' })).toBeFocused();
  await expect(panel(page)).toBeHidden();

  await account(page).click();
  const due = page.getByRole('link', { name: /^Due activities:/ });
  await due.click();
  await expect(page).toHaveURL(/\/activities$/);
  await expect(panel(page)).toBeHidden();
});

for (const width of [1440, 320]) {
  test(`account disclosure keeps persona details and controls within the panel at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto('/overview');
    await signIn(page, 'relationship');
    await account(page).press('Enter');

    const disclosure = panel(page);
    await expect(disclosure).toBeInViewport({ ratio: 1 });
    await expect(
      disclosure.getByText('CRM relationship manager · Fictional persona'),
    ).toBeVisible();
    await expect(disclosure.getByText('Visibility is simulated.')).toBeVisible();
    const selector = disclosure.getByRole('combobox', { name: 'Switch demo persona' });
    await expect(selector).toHaveValue('relationship');
    const controls = await disclosure.locator('select, button').evaluateAll((elements) =>
      elements.map((element) => {
        const { x, width } = element.getBoundingClientRect();
        return { x, width };
      }),
    );
    expect(controls).toHaveLength(3);
    expect(controls.slice(1)).toEqual([controls[0], controls[0]]);
    expect(await disclosure.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(
      0,
    );

    await page.keyboard.press('Tab');
    await expect(selector).toBeFocused();
    await page.keyboard.press('Space');
    await expect(selector).toHaveCSS('appearance', 'base-select');
    await expect(selector.locator('option:checked')).toBeInViewport();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await expect(selector).toHaveValue('team-lead');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(account(page)).toHaveAccessibleName('Demo account: Rina Cruz');
    await expect(account(page)).toBeFocused();
    await account(page).press('Enter');
    await disclosure.getByRole('button', { name: 'Log out' }).click();
    await expect(signInTrigger(page)).toBeFocused();
  });
}

test('a dirty record draft prompts on refresh and is never autosaved', async ({ page }) => {
  await page.goto('/overview');
  await signIn(page);
  await workspace(page).getByRole('link', { name: 'Contacts', exact: true }).click();
  const before = await page.evaluate((key) => localStorage.getItem(key), angularKey);
  await page.getByRole('button', { name: 'New contact' }).click();
  const draft = page.getByRole('dialog');
  const name = draft.getByRole('textbox', { name: 'Contact name', exact: true });
  await name.fill('Unsaved contact');

  const prompt = page.waitForEvent('dialog');
  await page.evaluate(() => {
    setTimeout(() => location.reload());
  });
  const cancelled = await prompt;
  expect(cancelled.type()).toBe('beforeunload');
  await cancelled.dismiss();
  await expect(name).toHaveValue('Unsaved contact');
  await expect(account(page)).toHaveAccessibleName('Demo account: Jamie Lee');

  const discarded = page.waitForEvent('dialog').then(async (dialog) => {
    expect(dialog.type()).toBe('beforeunload');
    await dialog.accept();
  });
  const loaded = page.waitForEvent('load');
  await page.evaluate(() => {
    setTimeout(() => location.reload());
  });
  await Promise.all([discarded, loaded]);
  await expect(signInTrigger(page)).toBeVisible();
  await expect(page).toHaveURL(/\/contacts$/);
  expect(await page.evaluate((key) => localStorage.getItem(key), angularKey)).toBe(before);
});

test('cancelling sign-in restores the Assistant overlay; activating a persona hides it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/contacts');
  const toggle = page.getByRole('button', { name: 'AI Assistant', exact: true });
  await toggle.click();
  const assistant = page.getByRole('complementary', { name: 'AI Assistant' });
  await expect(assistant).toBeVisible();
  await expect(page.locator('main')).toHaveAttribute('inert', '');
  await signInTrigger(page).click();
  await expect(assistant).toBeHidden();
  await expect(page.locator('main')).not.toHaveAttribute('inert');
  await page.keyboard.press('Escape');
  await expect(assistant).toBeVisible();
  await signIn(page);
  await expect(toggle).toHaveCount(0);
  await expect(page.locator('#workspace-assistant')).toHaveCount(0);
  await expect(page.locator('main')).not.toHaveAttribute('inert');
});

test('roles scope records, actions, notifications, routes and CSV', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 1, 12));
  const seed = seedCrm(date, 'PHP');
  const fixture: CrmData = {
    ...seed,
    opportunities: seed.opportunities.map((record) =>
      record.id === 'd2' ? { ...record, contactId: 'c1' } : record,
    ),
    activities: [
      ...seed.activities,
      {
        ...seed.activities[0],
        id: 'general-jamie',
        title: 'Jamie general task',
        opportunityId: null,
      },
      {
        ...seed.activities[0],
        id: 'linked-jamie',
        title: 'Cross-owner linked task',
        ownerId: 'u2',
      },
    ],
  };
  await installSnapshot(page, JSON.stringify({ version: 1, ...fixture }));
  await page.goto('/overview');
  await signIn(page);
  await expect(page.getByRole('link', { name: 'Due activities: 3' })).toBeVisible();
  await workspace(page).getByRole('link', { name: 'Pipeline', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Harbor Studio renewal', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Crestline Media rollout', exact: true }),
  ).toHaveCount(0);

  await switchPersona(page, 'team-lead');
  await expect(page).toHaveURL(/\/pipeline$/);
  await expect(
    page.getByRole('button', { name: 'Pineworks service agreement', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Harbor Studio renewal', exact: true }),
  ).toHaveCount(0);

  await switchPersona(page, 'relationship');
  await expect(page.getByRole('link', { name: 'Due activities: 2' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New opportunity' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Harbor Studio renewal', exact: true }).click();
  const details = page.getByRole('dialog');
  await expect(details.getByRole('button', { name: 'Edit opportunity' })).toHaveCount(0);
  await expect(details.getByText('Cross-owner linked task')).toBeVisible();
  await expect(details.getByText('Jamie general task')).toHaveCount(0);
  await details.getByRole('button', { name: 'Close', exact: true }).click();

  await workspace(page).getByRole('link', { name: 'Reports', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  const stream = await (await download).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk);
  const csv = Buffer.concat(chunks).toString('utf8');
  expect(csv).toContain('Harbor Studio renewal');
  expect(csv).not.toContain('Crestline Media rollout');

  await switchPersona(page, 'manager');
  await expect(page).toHaveURL(/\/reports$/);
  await workspace(page).getByRole('link', { name: 'Pipeline', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Crestline Media rollout', exact: true }),
  ).toBeVisible();
  await switchPersona(page, 'administrator');
  await expect(page).toHaveURL(/\/settings$/);
  await expect(workspace(page).getByRole('link')).toHaveCount(1);
  await expect(page.getByRole('link', { name: /^Due activities:/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Export backup' })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
});

test('standalone contact visibility expires on switch without removing the saved record', async ({
  page,
}) => {
  await page.goto('/overview');
  await signIn(page);
  await workspace(page).getByRole('link', { name: 'Contacts', exact: true }).click();
  await page.getByRole('button', { name: 'New contact' }).click();
  const draft = page.getByRole('dialog');
  await draft.getByRole('textbox', { name: 'Company', exact: true }).fill('Preview Company');
  await draft.getByRole('textbox', { name: 'Contact name', exact: true }).fill('Standalone Person');
  await draft.getByRole('button', { name: 'Save', exact: true }).click();
  const contact = page.getByRole('button', { name: 'Standalone Person', exact: true });
  await expect(contact).toBeVisible();
  await switchPersona(page, 'team-lead');
  await expect(contact).toHaveCount(0);
  await switchPersona(page, 'representative');
  await expect(contact).toHaveCount(0);
  await account(page).click();
  await panel(page).getByRole('button', { name: 'Log out' }).click();
  await expect(signInTrigger(page)).toBeFocused();
  await expect(page).toHaveURL(/\/contacts$/);
  await expect(contact).toBeVisible();
});

for (const currency of ['PHP', 'USD'] as const) {
  test(`${currency}: persona transitions and refresh do not write or alter a saved snapshot`, async ({
    page,
  }) => {
    const seed = seedCrm(date, currency);
    const snapshot = JSON.stringify(
      {
        version: 1,
        ...seed,
        demoGrants: undefined,
        preferences: { autoProbability: false },
        audit: [{ time: '2027-01-01T00:00:00.000Z', text: 'Prior CRM change' }],
        assistant: {
          mode: 'guided',
          messages: [{ role: 'user', text: 'Saved fictional conversation' }],
        },
      },
      null,
      2,
    );
    await installSnapshot(page, snapshot);
    await page.goto('/settings');
    const data = () =>
      page.evaluate(() => ({
        local: { ...localStorage },
        session: { ...sessionStorage },
        writes: Reflect.get(window, 'personaStorageWrites'),
      }));
    const before = await data();
    expect(before.local[angularKey]).toBe(snapshot);
    await signIn(page, 'administrator');
    await expect(page).toHaveURL(/\/settings$/);
    await switchPersona(page, 'relationship');
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole('button', { name: 'Export backup' })).toHaveCount(0);
    await expect(page.getByText('Prior CRM change')).toHaveCount(0);
    await expect(
      page.getByRole('checkbox', { name: /Automatic stage probability/ }),
    ).toBeDisabled();
    await account(page).click();
    await panel(page).getByRole('button', { name: 'Log out' }).click();
    await expect(signInTrigger(page)).toBeFocused();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByText('Saved fictional conversation', { exact: true })).toBeVisible();
    expect(await data()).toEqual(before);

    await signIn(page, 'manager');
    await workspace(page).getByRole('link', { name: 'Reports', exact: true }).click();
    await expect(page).toHaveURL(/\/reports$/);
    await expect(page.getByRole('heading', { name: 'Reports', exact: true })).toBeVisible();
    expect(await data()).toEqual(before);
    await page.reload();
    await expect(signInTrigger(page)).toBeVisible();
    await expect(page).toHaveURL(/\/reports$/);
    expect(await data()).toEqual(before);
  });
}

for (const action of ['logs out', 'switches personas'] as const) {
  test(`pending Role grants navigation is cancelled when Casey ${action}`, async ({ page }) => {
    const snapshot = JSON.stringify({ version: 1, ...seedCrm(date, 'PHP') });
    await installSnapshot(page, snapshot);
    await page.goto('/settings');
    await signIn(page, 'administrator');
    const historyLength = await page.evaluate(() => history.length);
    const chunk = Promise.withResolvers<string>();
    const release = Promise.withResolvers<void>();
    // Identify the lazy module by its content, independent of the generated chunk name.
    await page.route(/\.js(?:\?|$)/, async (route) => {
      const response = await route.fetch();
      if ((await response.text()).includes('Scroll demo persona grants')) {
        chunk.resolve(route.request().url());
        await release.promise;
      }
      await route.fulfill({ response });
    });

    const grants = page.getByRole('link', { name: 'User grants' });
    await grants.press('Enter');
    const url = await chunk.promise;
    const trigger = action === 'logs out' ? signInTrigger(page) : account(page);
    try {
      if (action === 'logs out') {
        await account(page).click();
        await panel(page).getByRole('button', { name: 'Log out' }).click();
      } else {
        await switchPersona(page, 'representative');
        await expect(trigger).toHaveAccessibleName('Demo account: Jamie Lee');
      }
      await expect(trigger).toBeFocused();
    } finally {
      release.resolve();
    }

    // Join the browser's original module load before checking for late activation.
    await page.evaluate(async (moduleUrl) => {
      await import(moduleUrl);
      await new Promise(requestAnimationFrame);
    }, url);
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
    await expect(grants).toHaveCount(0);
    await expect(page.getByRole('table', { name: 'Demo personas' })).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => history.length)).toBe(historyLength);
    expect(await page.evaluate(() => Reflect.get(window, 'personaStorageWrites'))).toEqual([]);
    expect(await page.evaluate((key) => localStorage.getItem(key), angularKey)).toBe(snapshot);
  });
}

test('Casey can revoke and re-enable a persona without changing CRM records', async ({ page }) => {
  const original = { version: 1, ...seedCrm(date, 'USD') };
  await installSnapshot(page, JSON.stringify(original));
  await page.goto('/settings/role-grants');
  await expect(page).toHaveURL(/\/settings$/);
  const grants = page.getByRole('link', { name: 'User grants' });
  await expect(grants).toHaveCount(0);
  await signIn(page, 'administrator');
  await grants.click();
  await expect(workspace(page).getByRole('link', { name: 'Settings' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  const table = page.getByRole('table', { name: 'Demo personas' });
  const jamie = table.getByRole('row', { name: /Jamie Lee/ });
  const revoke = jamie.getByRole('button', { name: 'Revoke Jamie Lee' });
  const enable = jamie.getByRole('button', { name: 'Enable Jamie Lee' });
  const administrator = table.getByRole('row', { name: /Casey Flores/ });
  await expect(administrator).toContainText('Current administrator');
  await expect(administrator.getByRole('button')).toHaveCount(0);
  await auditAccessibility(page);
  const writes = () => page.evaluate(() => Reflect.get(window, 'personaStorageWrites'));
  await revoke.press('Enter');
  const confirmation = page.getByRole('alertdialog', { name: 'Revoke Jamie Lee?' });
  await expect(confirmation.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await auditAccessibility(page);
  await page.keyboard.press('Escape');
  await expect(revoke).toBeFocused();
  expect(await writes()).toEqual([]);
  await revoke.press('Enter');
  await confirmation.getByRole('button', { name: 'Revoke', exact: true }).press('Enter');
  await expect(enable).toBeFocused();
  await expect(jamie).toContainText('Revoked');
  const persisted = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? ''),
    angularKey,
  );
  expect(persisted).toEqual({
    ...original,
    demoGrants: { ...original.demoGrants, representative: false },
    audit: [
      expect.objectContaining({
        actor: 'Casey Flores',
        action: 'Revoke persona',
        record: 'representative',
      }),
    ],
  });
  expect(await writes()).toEqual([angularKey]);

  await account(page).click();
  const switcher = panel(page).getByRole('combobox');
  await expect(switcher.locator('option[value=representative]')).toHaveCount(0);
  // Simulate a stale selection still present at the point of submission.
  await switcher.evaluate((element: HTMLSelectElement) => {
    element.add(new Option('Jamie Lee', 'representative'));
    element.value = 'representative';
  });
  await panel(page).getByRole('button', { name: 'Switch persona' }).click();
  await expect(panel(page)).toBeVisible();
  await expect(page).toHaveURL(/\/settings\/role-grants$/);
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Back to settings' }).press('Enter');
  await expect(grants).toBeFocused();
  await page.goBack();
  await expect(enable).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(signInTrigger(page)).toBeVisible();
  await signInTrigger(page).click();
  await expect(selectPersona(page).locator('option[value=representative]')).toHaveCount(0);
  await selectPersona(page).selectOption('administrator');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await grants.click();
  await enable.click();
  await page
    .getByRole('alertdialog', { name: 'Enable Jamie Lee?' })
    .getByRole('button', { name: 'Enable', exact: true })
    .click();
  await expect(revoke).toBeFocused();
  await switchPersona(page, 'representative');
  await expect(page).toHaveURL(/\/settings$/);
  await expect(grants).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/settings$/);
  await switchPersona(page, 'administrator');
  await grants.click();
  await account(page).click();
  await panel(page).getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(signInTrigger(page)).toBeFocused();
  await page.reload();
  await signInTrigger(page).click();
  await expect(selectPersona(page).locator('option[value=representative]')).toHaveCount(1);
});

test('Role grants remains keyboard operable on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/settings');
  await signIn(page, 'administrator');
  await page.getByRole('link', { name: 'User grants' }).press('Enter');
  const scrollRegion = page.getByRole('region', { name: 'Scroll demo persona grants' });
  await scrollRegion.press('ArrowRight');
  await expect
    .poll(() => scrollRegion.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  const revoke = page.getByRole('button', { name: 'Revoke Jamie Lee' });
  await revoke.press('Enter');
  await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(revoke).toBeFocused();
  await auditAccessibility(page);
});
