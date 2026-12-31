import { expect, test, type Locator, type Page } from '@playwright/test';
import { seedCrm } from '../src/app/data-access/fictional-seed';
import type { Communication, CrmData } from '../src/app/domain/crm';
import { auditAccessibility } from './audit-accessibility';

const key = 'relay-crm-angular-v1';
const button = (scope: Page | Locator, name: string) =>
  scope.getByRole('button', { name, exact: true });
const badge = (page: Page, count: number) =>
  page.getByRole('link', { name: `Inbox, ${count} open or unread` });
const readData = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!) as CrmData, key);
const form = (page: Page) => page.getByRole('dialog', { name: 'Log communication' });

async function load(page: Page, path: string, extra: Communication[] = []) {
  const seed = seedCrm('2026-01-15', 'PHP');
  const data = {
    version: 1,
    ...seed,
    activities: [],
    leads: [],
    communications: [...extra, ...seed.communications],
  };
  await page.addInitScript(
    ({ key, data }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data));
    },
    { key, data },
  );
  await page.goto(path);
}

async function log(page: Page, subject: string) {
  const dialog = form(page);
  const subjectInput = dialog.getByRole('textbox', { name: 'Subject', exact: true });
  await expect(subjectInput).toBeFocused();
  await subjectInput.fill(subject);
  await dialog.getByLabel('Message / notes').fill('Review the delivery window.');
  await button(dialog, 'Confirm and log').click();
  await expect(dialog).toBeHidden();
}

test('AC-13, AC-21: Pipeline note retains its original contact and alone prevents deletion', async ({
  page,
}) => {
  await load(page, '/pipeline');
  await button(page, 'Harbor Studio renewal').click();
  const deal = page.getByRole('dialog', { name: /Harbor Studio renewal/ });
  const remove = button(deal, 'Delete opportunity');
  await expect(remove).toBeEnabled();
  await expect(button(deal, 'Close')).toBeFocused();
  await button(deal, 'Log note').press('Enter');
  await expect(form(page).getByLabel('Type', { exact: true })).toHaveValue('Note');
  await expect(form(page).getByLabel('Related opportunity')).toHaveValue('d1');
  await expect(form(page).getByLabel('Contact')).toHaveValue(/Evelyn Wu/);
  await log(page, 'Delivery note');
  await expect(remove).toBeDisabled();
  await button(deal, 'Edit opportunity').click();
  const edit = page.getByRole('dialog', { name: 'Edit opportunity' });
  await edit.getByRole('combobox', { name: 'Contact', exact: true }).click();
  await page.getByRole('option', { name: /Theo Reed/ }).click();
  await button(edit, 'Save').click();
  await expect(deal).toContainText('Theo Reed');
  await button(deal, 'Open communication: Delivery note').click();
  const detail = page.getByRole('dialog', { name: /Delivery note/ });
  await expect(detail).toContainText('Evelyn Wu');
  await expect(detail).toContainText('Review the delivery window.');
  await page.keyboard.press('Escape');
  await expect(detail).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(deal).toBeHidden();
  await page.getByRole('link', { name: 'Contacts' }).click();
  await button(page, 'Delete contact Evelyn Wu').click();
  await expect(page.getByText(/Cannot delete a contact linked/).first()).toBeVisible();
  await badge(page, 1).click();
  await button(page, 'Delivery note').click();
  await expect(detail).toContainText('Evelyn Wu');
  await button(detail, 'Delete').click();
  const confirmation = page.getByRole('alertdialog', { name: 'Delete communication?' });
  await button(confirmation, 'Cancel').click();
  await expect(confirmation).toBeHidden();
  await expect(detail).toBeVisible();
  await button(detail, 'Delete').click();
  await button(confirmation, 'Delete').click();
  await expect(page.getByRole('searchbox')).toBeFocused();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Communications (3)' })).toBeVisible();
  const data = await readData(page);
  expect(data.opportunities.find(({ id }) => id === 'd1')?.contactId).toBe('c2');
  expect(data.contacts.some(({ id }) => id === 'c1')).toBe(true);
});

for (const width of [390, 1440]) {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`M07-01: keyboard deletion restores Pipeline focus at ${width}px (${reducedMotion})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion });
      const note: Communication = {
        id: 'pipeline-focus-note',
        type: 'Note',
        status: 'Logged',
        subject: 'Delivery window',
        body: 'Review the delivery window.',
        date: '2026-01-15',
        opportunityId: 'd1',
        contactId: 'c1',
      };
      await load(page, '/pipeline', [note]);

      await button(page, 'Harbor Studio renewal').press('Enter');
      const deal = page.getByRole('dialog', { name: /Harbor Studio renewal/ });
      const logNote = button(deal, 'Log note');
      const openNote = button(deal, 'Open communication: Delivery window');
      const deleteOpportunity = button(deal, 'Delete opportunity');
      await expect(deleteOpportunity).toBeDisabled();
      await openNote.press('Enter');
      const detail = page.getByRole('dialog', { name: /Delivery window/ });
      await button(detail, 'Delete').press('Enter');
      const confirmation = page.getByRole('alertdialog', { name: 'Delete communication?' });
      await expect(button(confirmation, 'Cancel')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(button(confirmation, 'Delete')).toBeFocused();
      await page.keyboard.press('Enter');

      await expect(detail).toBeHidden();
      await expect(openNote).toHaveCount(0);
      await expect(logNote).toBeFocused();
      await expect(logNote.and(page.locator(':focus-visible'))).toBeInViewport();
      await expect(logNote).toHaveCSS('outline-style', 'solid');
      await expect(logNote).toHaveCSS('outline-width', '2px');
      await page.keyboard.press('Tab');
      await expect(deleteOpportunity).toBeFocused();
      await auditAccessibility(page);
    });
  }
}

test('AC-13: combine search and type, log a manual inquiry and read an incoming inquiry once', async ({
  page,
}) => {
  await load(page, '/inbox');
  const search = page.getByRole('searchbox');
  const filter = page.getByLabel('Communication type');
  const rows = page.locator('tbody tr');
  await expect(rows.first()).toContainText('New website inquiry');
  await filter.selectOption('Note');
  await search.fill('PHASED');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Discovery meeting notes');
  await search.fill('Oak & Tide');
  await expect(page.getByText('No communications match your filters.')).toBeVisible();
  await expect(badge(page, 1)).toBeVisible();
  await filter.selectOption('Inquiry');
  await expect(rows.first()).toContainText('New website inquiry');
  await search.clear();
  await button(page, 'Log communication').click();
  await form(page).getByLabel('Type', { exact: true }).selectOption('Inquiry');
  await log(page, 'Manual inquiry');
  await expect(rows.filter({ hasText: 'Manual inquiry' })).toContainText('Logged');
  await search.fill('Unread');
  await button(page, 'New website inquiry').press('Enter');
  await expect(page.getByRole('dialog').getByText('Read', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(search).toBeFocused();
  await expect(badge(page, 0)).toBeVisible();
  await page.reload();
  await expect(filter).toHaveValue('');
  await expect(search).toHaveValue('');
  await expect(rows.filter({ hasText: 'New website inquiry' })).toContainText('Read');
  await expect(rows.filter({ hasText: 'Manual inquiry' })).toContainText('Logged');
});

test('AC-15: resolve a local handoff after a salesperson rename without changing history', async ({
  page,
}) => {
  const request: Communication = {
    id: 'fixture',
    type: 'Handoff',
    status: 'Open',
    subject: 'Review pricing',
    body: 'Ask Jamie Lee to review.',
    ownerId: 'u1',
    ownerName: 'Jamie Lee',
    date: '2026-01-15',
    opportunityId: null,
    contactId: null,
  };
  const external: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).hostname !== '127.0.0.1') external.push(request.url());
  });
  await load(page, '/sales-teams', [request]);
  await button(page, 'Edit Jamie Lee').click();
  await page.getByLabel('Full name').fill('Jamie Park');
  await button(page, 'Save').click();
  await expect(button(page, 'Edit Jamie Park')).toBeVisible();
  await badge(page, 2).click();
  await page.getByLabel('Communication type').selectOption('Handoff');
  await button(page, 'Review pricing').click();
  const detail = page.getByRole('dialog', { name: /Review pricing/ });
  await expect(detail).toContainText('Jamie Lee');
  await expect(detail.getByRole('combobox')).toHaveCount(0);
  await button(detail, 'Resolve handoff').click();
  await expect(detail).toBeHidden();
  await expect(badge(page, 1)).toBeVisible();
  await page.reload();
  await button(page, 'Review pricing').click();
  await expect(detail).toContainText('Resolved');
  await expect(detail.getByRole('button', { name: /resolve|reopen|reassign/i })).toHaveCount(0);
  expect((await readData(page)).communications.find(({ id }) => id === request.id)).toEqual({
    ...request,
    status: 'Resolved',
  });
  expect(external).toEqual([]);
});

test('M07: validation, discard, optional links, and local email logging', async ({ page }) => {
  await load(page, '/inbox');
  await button(page, 'Log communication').click();
  const dialog = form(page);
  const subject = dialog.getByLabel('Subject');
  const body = dialog.getByLabel('Message / notes');
  const save = button(dialog, 'Confirm and log');
  await subject.fill('  ');
  await body.fill('  ');
  await save.click();
  await expect(dialog.getByText('Subject is required.')).toBeVisible();
  await expect(dialog.getByText('Message is required.')).toBeVisible();
  await subject.fill('s'.repeat(201));
  await body.fill('m'.repeat(5001));
  await save.click();
  await expect(dialog.getByText(/200 characters/)).toBeVisible();
  await expect(dialog.getByText(/5000 characters/)).toBeVisible();
  await page.keyboard.press('Escape');
  await button(page.getByRole('alertdialog'), 'Discard').click();
  await expect(dialog).toBeHidden();
  expect((await readData(page)).communications).toHaveLength(3);
  await button(page, 'Log communication').click();
  await dialog.getByLabel('Type', { exact: true }).selectOption('Email');
  await dialog.getByLabel('Contact').selectOption('c3');
  await dialog.getByLabel('Related opportunity').selectOption('d1');
  await expect(dialog.getByLabel('Contact')).toHaveValue(/Evelyn Wu/);
  await dialog.getByLabel('Related opportunity').selectOption('');
  await expect(dialog.getByLabel('Contact')).toHaveValue('c3');
  await log(page, 'Local email');
  await expect(page.getByRole('row').filter({ hasText: 'Local email' })).toContainText(
    'Simulated sent',
  );
  expect((await readData(page)).communications[0]).toMatchObject({
    contactId: 'c3',
    opportunityId: null,
  });
});

for (const width of [1440, 800, 390]) {
  test(`Inbox keyboard, layout and accessibility at ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 900 });
    await load(page, '/inbox');
    const opener = button(page, 'Log communication');
    await expect(opener).toBeVisible();
    expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await auditAccessibility(page);
    await opener.press('Enter');
    await expect(form(page).getByLabel('Subject')).toBeFocused();
    await auditAccessibility(page);
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
    const note = button(page, 'Discovery meeting notes');
    await note.press('Enter');
    await expect(button(page.getByRole('dialog'), 'Close')).toBeFocused();
    await auditAccessibility(page);
    await page.keyboard.press('Escape');
    await expect(note).toBeFocused();
  });
}
