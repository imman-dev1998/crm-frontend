import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { seedCrm } from '../src/app/data-access/fictional-seed';
import type { CrmData } from '../src/app/domain/crm';
import { auditAccessibility } from './audit-accessibility';

const today = '2026-01-15';
const angularKey = 'relay-crm-angular-v1';
const prototypeKey = 'relay-crm-v1';
const usd = { version: 1, ...seedCrm(today, 'USD') };
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const preference = (page: Page) =>
  page.getByRole('checkbox', { name: 'Automatic stage probability' });

async function loadSettings(page: Page, raw: string, unavailable?: 'read' | 'write') {
  await page.clock.setFixedTime(new Date(2026, 0, 15, 12));
  await page.addInitScript(
    ({ angularKey, prototypeKey, raw, unavailable }) => {
      const { getItem, setItem, removeItem, clear } = Storage.prototype;
      if (!sessionStorage.getItem('settings-fixture')) {
        localStorage.setItem(angularKey, raw);
        localStorage.setItem(prototypeKey, 'prototype fixture');
        sessionStorage.setItem('settings-fixture', 'true');
      }
      const record = (operation: string) =>
        sessionStorage.setItem(
          'storage-calls',
          (sessionStorage.getItem('storage-calls') ?? '') + operation + '\n',
        );
      Storage.prototype.getItem = function (key) {
        if (this === localStorage && key === prototypeKey) record('get:' + key);
        if (this === localStorage && key === angularKey && unavailable === 'read') {
          throw new Error('Storage read blocked');
        }
        return getItem.call(this, key);
      };
      Storage.prototype.setItem = function (key, value) {
        if (this === localStorage) {
          record('set:' + key);
          if (unavailable) throw new Error('Storage write blocked');
        }
        setItem.call(this, key, value);
      };
      Storage.prototype.removeItem = function (key) {
        if (this === localStorage) record('remove:' + key);
        removeItem.call(this, key);
      };
      Storage.prototype.clear = function () {
        if (this === localStorage) record('clear');
        clear.call(this);
      };
      Object.defineProperty(window, 'readSettingsStorage', {
        value: () => ({
          raw: getItem.call(localStorage, angularKey),
          prototype: getItem.call(localStorage, prototypeKey),
          calls: (sessionStorage.getItem('storage-calls') ?? '').split('\n').filter(Boolean),
        }),
      });
    },
    { angularKey, prototypeKey, raw, unavailable },
  );
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
}

type StorageEvidence = { raw: string; prototype: string; calls: string[] };

function storage(page: Page) {
  return page.evaluate(() =>
    (window as Window & { readSettingsStorage(): StorageEvidence }).readSettingsStorage(),
  );
}

async function downloadBackup(page: Page): Promise<CrmData & { version: number }> {
  const downloading = page.waitForEvent('download');
  await button(page, 'Export backup').click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('relay-crm-backup.json');
  return JSON.parse(await readFile(await download.path(), 'utf8'));
}

async function openReset(page: Page) {
  await button(page, 'Reset data').click();
  const dialog = page.getByRole('alertdialog', { name: 'Reset sample data?' });
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  return dialog;
}

test('AC-07: the persisted preference governs Pipeline moves, not closing or reopening', async ({
  page,
}) => {
  const data = seedCrm(today, 'PHP');
  const original = data.opportunities.find(({ stage }) => stage === 'New')!;
  const record = { ...original, probability: 31, ownerId: null, expectedCloseDate: '2026-01-01' };
  await loadSettings(
    page,
    JSON.stringify({
      version: 1,
      ...data,
      opportunities: data.opportunities.map((item) => (item.id === record.id ? record : item)),
    }),
  );
  await preference(page).focus();
  await page.keyboard.press('Space');
  expect((await storage(page)).calls).toEqual([]);
  await button(page, 'Save preferences').click();
  await page.reload();
  await expect(preference(page)).not.toBeChecked();
  expect((await storage(page)).calls).toEqual(['set:' + angularKey]);
  await expect(
    page.getByRole('table', { name: 'Recent audit history' }).locator('tbody tr'),
  ).toHaveCount(1);

  const pipeline = () => page.getByRole('link', { name: 'Pipeline', exact: true }).click();
  const move = async (stage: string, probability: number) => {
    const detail = page.getByRole('dialog', { name: record.title });
    await detail.getByRole('button', { name: stage, exact: true }).click();
    await expect(detail.getByText('Win probability', { exact: true }).locator('..')).toContainText(
      probability + '%',
    );
  };
  await pipeline();
  await button(page, record.title).click();
  await move('Qualified', 31);
  await move('New', 31);
  await move('Won', 100);
  await move('Qualified', 45);
  await move('New', 45);
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await preference(page).check();
  await button(page, 'Save preferences').click();
  await page.reload();
  await expect(preference(page)).toBeChecked();
  await pipeline();
  await button(page, record.title).click();
  await move('Proposal', 75);
});

test('AC-17 and AC-22: USD stays authoritative; backup is complete; only confirmation replaces data', async ({
  page,
}) => {
  const audit = Array.from({ length: 105 }, (_, index) => ({
    text: 'Audit ' + (105 - index),
    time: '2026-01-15T12:00:00.000Z',
  }));
  const messages = Array.from({ length: 65 }, (_, index) => ({
    role: 'user' as const,
    text: 'Message ' + index,
  }));
  const raw = JSON.stringify(
    {
      ...usd,
      demoGrants: undefined,
      preferences: { autoProbability: true },
      audit,
      assistant: { mode: 'guided', messages },
    },
    null,
    2,
  );
  await loadSettings(page, raw);
  expect(await storage(page)).toEqual({ raw, prototype: 'prototype fixture', calls: [] });
  await expect(page.getByText('USD', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Pipeline', exact: true }).click();
  const record = usd.opportunities.find(({ stage }) => stage === 'New')!;
  await button(page, record.title).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Proposal', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await preference(page).uncheck();
  await button(page, 'Save preferences').click();
  const edited = await storage(page);
  expect(edited.calls).toEqual(Array(2).fill('set:' + angularKey));
  await page.reload();
  await expect(preference(page)).not.toBeChecked();
  const backup = await downloadBackup(page);
  expect(backup).toEqual(JSON.parse(edited.raw));
  expect(backup).toMatchObject({
    version: 1,
    currency: 'USD',
    assistant: { mode: 'guided', messages: messages.slice(-60) },
  });
  const updated = backup.opportunities.find(({ id }) => id === record.id)!;
  expect(updated).toMatchObject({ stage: 'Proposal', valueMinor: record.valueMinor });
  expect(updated.history.slice(1)).toEqual(record.history);
  expect(backup.audit).toHaveLength(100);
  expect(backup.audit.slice(2)).toEqual(audit.slice(0, 98));
  const recent = page.getByRole('table', { name: 'Recent audit history' }).locator('tbody tr');
  await expect(recent.locator('td:last-child')).toHaveText(
    backup.audit.slice(0, 10).map(({ text }) => text),
  );
  await expect(recent.locator('time')).toHaveCount(10);
  await expect(recent.nth(1)).toContainText('Signed-out workspace');
  await expect(recent.nth(1)).toContainText(record.id);
  await expect(recent.nth(2).getByRole('cell', { name: 'Unavailable' })).toHaveCount(3);

  await (await openReset(page)).getByRole('button', { name: 'Cancel' }).click();
  await expect(button(page, 'Reset data')).toBeFocused();
  expect(await storage(page)).toEqual(edited);
  const dialog = await openReset(page);
  await dialog.getByRole('button', { name: 'Reset data' }).click();
  await expect(page.getByText('Sample data reset.', { exact: true })).toBeVisible();
  const reset = await storage(page);
  expect(JSON.parse(reset.raw)).toEqual({ version: 1, ...seedCrm(today, 'PHP') });
  expect(reset.calls).toEqual(Array(3).fill('set:' + angularKey));
  expect(reset.prototype).toBe('prototype fixture');
});

const { currency: _currency, ...missingCurrency } = usd;
for (const [label, raw] of [
  ['malformed JSON', '{'],
  ['missing currency', JSON.stringify(missingCurrency)],
  ['unsupported currency', JSON.stringify({ ...usd, currency: 'EUR' })],
  ['unknown schema', JSON.stringify({ ...usd, version: 2 })],
]) {
  test(`AC-18: ${label} remains untouched until reset is confirmed`, async ({ page }) => {
    await loadSettings(page, raw);
    await expect(page.getByRole('status')).toContainText('Stored CRM data is invalid');
    await expect(preference(page)).toBeDisabled();
    await expect(button(page, 'Export backup')).toBeDisabled();
    await expect(page.getByRole('heading', { name: 'Recent audit history' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Pipeline', exact: true }).click();
    await expect(button(page, 'New opportunity')).toBeDisabled();
    await page.getByRole('link', { name: 'Settings', exact: true }).click();
    await openReset(page);
    await page.keyboard.press('Escape');
    await expect(button(page, 'Reset data')).toBeFocused();
    expect(await storage(page)).toEqual({ raw, prototype: 'prototype fixture', calls: [] });
    await (await openReset(page)).getByRole('button', { name: 'Reset data' }).click();
    await expect(preference(page)).toBeChecked();
    expect(await storage(page)).toEqual({
      raw: JSON.stringify({ version: 1, ...seedCrm(today, 'PHP') }),
      prototype: 'prototype fixture',
      calls: ['set:' + angularKey],
    });
  });
}

for (const unavailable of ['read', 'write'] as const) {
  test(`AC-18: blocked storage ${unavailable} permits session-only edits and backup`, async ({
    page,
  }) => {
    const raw = JSON.stringify(usd);
    await loadSettings(page, raw, unavailable);
    await preference(page).uncheck();
    await button(page, 'Save preferences').click();
    await expect(
      page.getByText('Storage unavailable. Changes will last only for this session.'),
    ).toBeVisible();
    await expect(page.getByText('Preferences updated for this session only.')).toBeVisible();
    expect(await downloadBackup(page)).toMatchObject({
      currency: unavailable === 'read' ? 'PHP' : 'USD',
      preferences: { autoProbability: false },
    });
    expect(await storage(page)).toEqual({
      raw,
      prototype: 'prototype fixture',
      calls: unavailable === 'read' ? [] : ['set:' + angularKey],
    });
    await page.reload();
    await expect(preference(page)).toBeChecked();
  });
}

test('AC-18: failed recovery leaves invalid data in place', async ({ page }) => {
  await loadSettings(page, '{', 'write');
  await (await openReset(page)).getByRole('button', { name: 'Reset data' }).click();
  await expect(page.getByText('Unable to reset stored CRM data.', { exact: false })).toBeVisible();
  await expect(preference(page)).toBeDisabled();
  expect(await storage(page)).toEqual({
    raw: '{',
    prototype: 'prototype fixture',
    calls: ['set:' + angularKey],
  });
});

test('saved Pipeline and Assistant preferences survive reload without clearing conversation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const message = { role: 'user', text: 'Preserve this fictional conversation' };
  await loadSettings(
    page,
    JSON.stringify({ ...usd, assistant: { mode: 'guided', messages: [message] } }),
  );
  const assistant = button(page, 'AI Assistant');
  const assistantPreference = page.getByRole('checkbox', { name: /Simulated Assistant/ });
  const pipelineDefault = page.getByRole('combobox', { name: 'Default Pipeline view' });
  const save = button(page, 'Save preferences');
  const settings = page.getByRole('link', { name: 'Settings', exact: true });
  const pipeline = page.getByRole('link', { name: 'Pipeline', exact: true });
  await expect(assistant).toHaveAttribute('aria-expanded', 'true');
  await pipelineDefault.selectOption('list');
  await assistantPreference.uncheck();
  await expect(assistant).toHaveAttribute('aria-expanded', 'true');
  await save.click();
  await expect(assistant).toHaveCount(0);
  await pipeline.click();
  await expect(button(page, 'List')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Board').click();
  await expect(button(page, 'Board')).toHaveAttribute('aria-pressed', 'true');
  expect((await storage(page)).calls).toEqual(['set:' + angularKey]);
  await page.reload();
  await expect(button(page, 'List')).toHaveAttribute('aria-pressed', 'true');
  await expect(assistant).toHaveCount(0);
  await settings.click();
  await expect(pipelineDefault).toHaveValue('list');
  await assistantPreference.check();
  await save.click();
  await expect(assistant).toHaveAttribute('aria-expanded', 'false');
  await assistant.click();
  await expect(page.getByText(message.text, { exact: true })).toBeVisible();
  expect(await downloadBackup(page)).toMatchObject({
    assistant: { mode: 'guided', messages: [message] },
  });
});

for (const width of [390, 1440]) {
  test(`Settings keyboard, layout and axe at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await loadSettings(page, JSON.stringify(usd));
    await preference(page).focus();
    await page.keyboard.press('Space');
    await expect(preference(page)).not.toBeChecked();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('checkbox', { name: /Simulated Assistant/ })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(button(page, 'Save preferences')).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect(button(page, 'Export backup')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(button(page, 'Reset data')).toBeFocused();
    await expect(page.locator('button:focus-visible', { hasText: 'Reset data' })).toBeInViewport();
    expect(
      await page.locator('main').evaluate((main) => main.scrollWidth <= main.clientWidth),
    ).toBe(true);
    await auditAccessibility(page);
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }),
    ).toBeFocused();
    await auditAccessibility(page);
    await page.keyboard.press('Escape');
    await expect(button(page, 'Reset data')).toBeFocused();
  });
}
