import { expect, test, type Locator, type Page } from '@playwright/test';
import type { CrmData, Opportunity } from '../src/app/domain/crm';

const storageKey = 'relay-crm-angular-v1';
const button = (scope: Page | Locator, name: string) =>
  scope.getByRole('button', { name, exact: true });
const readData = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!) as CrmData, storageKey);
const openDialog = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true });
const topDialog = (page: Page) => page.locator('mat-dialog-container').last();

async function choose(form: Locator, label: string, option: string) {
  const select = form.getByRole('combobox', { name: label, exact: true });
  await select.click();
  await select.page().getByRole('option', { name: option, exact: true }).click();
}

async function drag(page: Page, title: string, from: string, to: string) {
  const lane = (name: string) => page.getByRole('region', { name, exact: true });
  const source = lane(from)
    .locator('article')
    .filter({ has: button(page, title) })
    .locator('.drag-handle');
  const target = lane(to).locator('.lane-body');
  await source.scrollIntoViewIfNeeded();
  const start = (await source.boundingBox())!;
  const end = (await target.boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(start.x + start.width / 2 + 12, start.y + start.height / 2, { steps: 2 });
  await page.mouse.move(end.x + 14, end.y + 18, { steps: 18 });
  await page.mouse.up();
}

test('M05: board defaults, lane totals, sortable list, filtered KPIs and route-local Leads filters', async ({
  page,
}) => {
  await page.goto('/');
  const board = page.getByRole('region', { name: 'Pipeline board' });
  await expect(board.locator('h2')).toHaveText([
    'New 2',
    'Qualified 2',
    'Proposal 2',
    'Won 2',
    'Lost 1',
  ]);
  await expect(page.getByText('PHP 111,400.00', { exact: true })).toBeVisible();
  await expect(page.getByText('PHP 52,700.00', { exact: true })).toBeVisible();
  await expect(board.getByText('Call overdue', { exact: false })).toBeVisible();
  await button(page, 'List').click();
  await page.getByRole('columnheader', { name: 'Value', exact: true }).click();
  await expect(page.locator('tbody tr').first()).toContainText('Blueport Works consultation');
  await page.getByRole('columnheader', { name: 'Value', exact: true }).click();
  await expect(page.locator('tbody tr').first()).toContainText('Atlas Supply partnership');
  const search = page.getByRole('searchbox', { name: 'Search opportunities' });
  await search.fill('hArBoR');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.getByText('PHP 2,700.00', { exact: true })).toBeVisible();
  await search.fill('unmatched!');
  await expect(page.getByText('No matching records.')).toBeVisible();

  await page.getByRole('link', { name: 'Leads', exact: true }).click();
  await expect(page.getByText('PHP 75,500.00', { exact: true })).toBeVisible();
  await page.getByLabel('Lead status').selectOption('Qualified');
  const lead = button(page, 'Willow Partners referral');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await lead.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toContainText('88 / 100');
  await page.keyboard.press('Escape');
  await expect(lead).toBeFocused();
  await page.reload();
  await expect(page).toHaveURL(/\/leads$/);
  await expect(page.getByLabel('Lead status')).toHaveValue('all');
  await expect(page.locator('tbody tr')).toHaveCount(4);
  await page.getByRole('columnheader', { name: 'Score', exact: true }).click();
  await expect(page.locator('tbody tr').first()).toContainText('Lumen Foods inquiry');
  await page.getByLabel('Lead salesperson').selectOption('u2');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody tr').first()).toContainText('Willow Partners referral');
});

test('M05: retained USD dataset and half-up weighted forecast reconcile in both views', async ({
  page,
}) => {
  await page.goto('/pipeline');
  const snapshot = await readData(page);
  const tiny = snapshot.opportunities.slice(0, 3).map((record, index) => ({
    ...record,
    title: 'Rounding example ' + (index + 1),
    valueMinor: 1,
    probability: index === 2 ? 49 : 50,
  }));
  await page.evaluate(({ key, data }) => localStorage.setItem(key, JSON.stringify(data)), {
    key: storageKey,
    data: {
      ...snapshot,
      currency: 'USD',
      opportunities: [...tiny, ...snapshot.opportunities.slice(3)],
    },
  });
  await page.reload();
  await page.getByRole('searchbox').fill('ROUNDING EXAMPLE');
  const forecast = page.locator('.kpi').filter({ hasText: 'Weighted forecast' });
  await expect(forecast).toContainText('USD 0.02');
  await expect(page.locator('.kpi').filter({ hasText: 'Open pipeline value' })).toContainText(
    'USD 0.03',
  );
  await button(page, 'List').click();
  await expect(page.getByRole('table').getByText('USD 0.01', { exact: true })).toHaveCount(3);
  await expect(forecast).toContainText('USD 0.02');
  await button(page, 'New opportunity').click();
  await expect(
    topDialog(page).getByRole('textbox', { name: 'Expected value (USD)' }),
  ).toBeVisible();
});

test('M05: both contact-prefilled forms, lead archive/restore/qualify, atomic conversion and historic contact', async ({
  page,
}) => {
  await page.goto('/contacts');
  await button(page, 'Evelyn Wu').click();
  const contact = page.getByRole('dialog', { name: /Evelyn Wu/ });
  await button(contact, 'Harbor Studio renewal').click();
  await expect(topDialog(page)).toContainText('Call overdue');
  await expect(topDialog(page)).toContainText('Communication');
  await page.keyboard.press('Escape');
  await button(contact, 'New opportunity').click();
  const opportunityForm = openDialog(page, 'New opportunity');
  await expect(
    opportunityForm.getByRole('combobox', { name: 'Contact', exact: true }),
  ).toContainText('Evelyn Wu');
  await button(opportunityForm, 'Cancel').click();

  await button(contact, 'New lead').click();
  const leadForm = openDialog(page, 'New lead');
  await expect(leadForm.getByRole('combobox', { name: 'Contact', exact: true })).toContainText(
    'Evelyn Wu',
  );
  await leadForm.getByRole('textbox', { name: 'Lead title' }).fill('Demo qualified lead');
  await choose(leadForm, 'Priority', 'High');
  await leadForm.getByRole('textbox', { name: 'Potential value (PHP)' }).fill('1.2');
  await button(leadForm, 'Save').click();
  await button(contact, 'Demo qualified lead').click();
  const lead = page.getByRole('dialog', { name: /Demo qualified lead/ });
  await button(lead, 'Archive').click();
  await button(page.getByRole('alertdialog'), 'Cancel').click();
  await expect(button(lead, 'Qualify lead')).toBeVisible();
  await button(lead, 'Archive').click();
  await button(page.getByRole('alertdialog'), 'Archive').click();
  await expect(button(lead, 'Qualify lead')).toHaveCount(0);
  await button(lead, 'Restore').click();
  await button(lead, 'Qualify lead').click();
  await expect(lead).toContainText('95 / 100');
  await button(lead, 'Convert to opportunity').click();
  const conversion = openDialog(page, 'Convert to opportunity');
  await expect(conversion.getByRole('textbox', { name: 'Expected value (PHP)' })).toHaveValue(
    '1.20',
  );
  await choose(conversion, 'Salesperson', 'Morgan Kim');
  await conversion.getByRole('textbox', { name: 'Opportunity title' }).fill('Demo converted deal');
  await button(conversion, 'Convert').click();
  await expect(page).toHaveURL(/\/pipeline$/);
  const converted = page.getByRole('dialog', { name: /Demo converted deal/ });
  await expect(converted).toContainText('45%');
  await expect(converted).toContainText('Morgan Kim');
  await expect(button(converted, 'Delete opportunity')).toBeDisabled();
  await button(converted, 'Edit opportunity').click();
  await choose(openDialog(page, 'Edit opportunity'), 'Contact', 'Theo Reed · Crestline Media');
  await button(topDialog(page), 'Save').click();
  await expect(converted).toContainText('Theo Reed');
  const persisted = await readData(page);
  const historical = persisted.leads.find(({ title }) => title === 'Demo qualified lead');
  expect(historical).toMatchObject({
    status: 'Converted',
    contactId: 'c1',
    ownerId: null,
    valueMinor: 120,
  });
  expect(
    persisted.opportunities.filter(({ id }) => id === historical?.convertedOpportunityId),
  ).toEqual([
    expect.objectContaining({
      stage: 'Qualified',
      probability: 45,
      ownerId: 'u2',
      contactId: 'c2',
      priority: 'High',
    }),
  ]);
  await expect(openDialog(page, 'Edit opportunity')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Leads', exact: true }).click();
  await button(page, 'Demo qualified lead').click();
  await expect(topDialog(page)).toContainText('Evelyn Wu');
  await expect(button(topDialog(page), 'Edit lead')).toHaveCount(0);
  await expect(button(topDialog(page), 'Convert to opportunity')).toHaveCount(0);
  await button(topDialog(page), 'Demo converted deal').click();
  await expect(topDialog(page)).toContainText('Theo Reed');
});

for (const width of [1440, 390]) {
  test(`M05: closing a converted opportunity restores keyboard focus at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/leads');
    const title = 'Willow Partners referral';
    await button(page, title).press('Enter');
    const lead = page.getByRole('dialog', { name: /Willow Partners referral/ });
    await expect(button(lead, 'Close')).toBeFocused();
    await button(lead, 'Convert to opportunity').press('Enter');
    const form = openDialog(page, 'Convert to opportunity');
    await expect(form.getByRole('textbox', { name: 'Opportunity title' })).toBeFocused();
    await button(form, 'Convert').press('Enter');

    await expect(page).toHaveURL(/\/pipeline$/);
    const opportunity = page.getByRole('dialog', { name: /Willow Partners referral/ });
    await expect(button(opportunity, 'Close')).toBeFocused();
    await page.keyboard.press('Escape');

    const record = button(page.getByRole('region', { name: 'Qualified', exact: true }), title);
    await expect(record).toBeFocused();
    await expect(record).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(opportunity).toBeVisible();
  });
}

test('M05: direct and lane creation, automatic stage changes, loss validation and pending work warning', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.goto('/pipeline');
  const assistant = button(page, 'Close assistant');
  if (await assistant.isVisible()) await assistant.click();
  await button(page, 'New opportunity').click();
  const form = openDialog(page, 'New opportunity');
  await form.getByRole('textbox', { name: 'Opportunity title' }).fill('Direct draft');
  await choose(form, 'Contact', 'Avery Young · Blueport Works');
  await form.getByLabel('Expected close date').fill('2020-01-01');
  await form.getByRole('spinbutton', { name: 'Win probability (%)' }).fill('20.5');
  await button(form, 'Save').click();
  await expect(form.getByText('Enter a whole number from 0 to 100.')).toBeVisible();
  await form.getByRole('spinbutton', { name: 'Win probability (%)' }).fill('20');
  await button(form, 'Save').click();
  await button(page, 'Direct draft').click();
  await expect(topDialog(page)).toContainText('Overdue');
  await expect(topDialog(page)).toContainText('Unassigned');
  await button(topDialog(page), 'Proposal').click();
  await expect(topDialog(page)).toContainText('75%');
  await page.keyboard.press('Escape');

  await button(page, 'Add opportunity in Qualified').click();
  await expect(form.getByRole('combobox', { name: 'Stage', exact: true })).toHaveText('Qualified');
  await button(form, 'Cancel').click();
  await expect(button(page, 'Add opportunity in Lost')).toHaveCount(0);
  await drag(page, 'Harbor Studio renewal', 'New', 'Lost');
  const loss = page.getByRole('dialog', { name: /Mark opportunity lost/ });
  await button(loss, 'Mark lost').click();
  await expect(loss.getByText('Reason for loss is required.')).toBeVisible();
  await button(loss, 'Cancel').click();
  await expect(page.getByRole('region', { name: 'New', exact: true })).toContainText(
    'Harbor Studio renewal',
  );
  await button(page, 'Harbor Studio renewal').click();
  await button(topDialog(page), 'Lost').click();
  await loss.getByRole('textbox', { name: 'Reason for loss' }).fill('  Budget paused  ');
  await button(loss, 'Mark lost').click();
  await expect(page.getByText(/Linked activities remain pending/)).toBeVisible();
  await expect(topDialog(page)).toContainText('Actual close');
  await expect(topDialog(page)).toContainText('0%');
  await expect(button(topDialog(page), 'Delete opportunity')).toBeDisabled();
  const lost = (await readData(page)).opportunities.find(({ id }) => id === 'd1')!;
  expect(lost).toMatchObject({ stage: 'Lost', probability: 0, lossReason: 'Budget paused' });
  expect(lost.closedDate).not.toBeNull();
  expect((await readData(page)).activities.find(({ id }) => id === 'a1')?.status).toBe('Pending');

  await button(topDialog(page), 'Won').click();
  await expect(topDialog(page)).toContainText('100%');
  await expect(topDialog(page)).toContainText('Stage changed: Lost → Won');
  await page.keyboard.press('Escape');

  await button(page, 'Direct draft').click();
  await button(topDialog(page), 'Delete opportunity').click();
  await button(page.getByRole('alertdialog'), 'Cancel').click();
  await expect(topDialog(page)).toContainText('Direct draft');
  await button(topDialog(page), 'Delete opportunity').click();
  await button(page.getByRole('alertdialog'), 'Delete').click();
  await expect(button(page, 'Direct draft')).toHaveCount(0);
  await expect(page.getByRole('searchbox')).toBeFocused();
});

test('M05: auto-off preserves manual probability; drag, details and edit all reopen at 45%', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.goto('/pipeline');
  const snapshot = await readData(page);
  const won = snapshot.opportunities.find(({ id }) => id === 'd7')!;
  const extra: Opportunity = { ...won, id: 'reopen-edit', title: 'Reopen by editing' };
  const manual = snapshot.opportunities.find(({ id }) => id === 'd1')!;
  await page.evaluate(({ key, data }) => localStorage.setItem(key, JSON.stringify(data)), {
    key: storageKey,
    data: {
      ...snapshot,
      preferences: { autoProbability: false },
      opportunities: [...snapshot.opportunities, extra],
    },
  });
  await page.reload();
  const assistant = button(page, 'Close assistant');
  if (await assistant.isVisible()) await assistant.click();
  await drag(page, manual.title, 'New', 'Proposal');
  await expect(page.getByRole('region', { name: 'Proposal', exact: true })).toContainText(
    manual.title,
  );
  await drag(page, won.title, 'Won', 'Qualified');
  await expect(page.getByRole('region', { name: 'Qualified', exact: true })).toContainText(
    won.title,
  );
  await button(page, 'Blueport Works consultation').click();
  await button(topDialog(page), 'Qualified').click();
  await page.keyboard.press('Escape');
  await button(page, extra.title).click();
  await button(topDialog(page), 'Edit opportunity').click();
  const form = openDialog(page, 'Edit opportunity');
  await choose(form, 'Stage', 'Qualified');
  await expect(form.getByRole('spinbutton', { name: 'Win probability (%)' })).toHaveValue('45');
  await button(form, 'Save').click();
  await expect(topDialog(page)).toContainText('45%');
  const after = await readData(page);
  for (const id of ['d7', 'd9', extra.id]) {
    expect(after.opportunities.find((record) => record.id === id)).toMatchObject({
      stage: 'Qualified',
      probability: 45,
      closedDate: null,
      lossReason: null,
      history: [
        expect.objectContaining({ text: expect.stringContaining('→ Qualified') }),
        expect.any(Object),
      ],
    });
  }
  expect(after.opportunities.find(({ id }) => id === manual.id)).toMatchObject({
    stage: 'Proposal',
    probability: manual.probability,
  });
  await button(topDialog(page), 'Edit opportunity').click();
  await form.getByRole('spinbutton', { name: 'Win probability (%)' }).fill('52');
  await button(form, 'Save').click();
  await expect(topDialog(page)).toContainText('52%');
});

test('M05: salesperson shortcut shows only that owner’s open work and clears on reload', async ({
  page,
}) => {
  await page.goto('/sales-teams');
  await page.getByRole('link', { name: 'View pipeline for Morgan Kim' }).click();
  await expect(page).toHaveURL(/\/pipeline$/);
  await expect(page.getByLabel('Opportunity salesperson')).toHaveValue('u2');
  await expect(page.getByLabel('Stage filter')).toHaveValue('open');
  await expect(page.getByText('PHP 40,600.00', { exact: true })).toBeVisible();
  await expect(button(page, 'Blueport Works consultation')).toHaveCount(0);
  await expect(page.locator('.deal-card')).toHaveCount(2);
  await page.reload();
  await expect(page.getByLabel('Opportunity salesperson')).toHaveValue('all');
  await expect(page.getByLabel('Stage filter')).toHaveValue('all');
  await expect(page.locator('.deal-card')).toHaveCount(9);
});

test('M05: mobile board/list scroll within the page and keyboard stage action is available', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/pipeline');
  const board = page.getByRole('region', { name: 'Pipeline board' });
  expect(await board.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await button(page, 'Harbor Studio renewal').press('Enter');
  const move = button(topDialog(page), 'Qualified');
  await move.focus();
  expect(await move.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe('none');
  await page.keyboard.press('Enter');
  await expect(move).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(button(page, 'Harbor Studio renewal')).toBeFocused();
  await button(page, 'List').press('Enter');
  const list = page.getByRole('region', { name: 'Opportunity list' });
  expect(await list.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  await button(page, 'New opportunity').click();
  await expect(topDialog(page).locator('.grid')).toHaveCSS(
    'grid-template-columns',
    /^\d+(\.\d+)?px$/,
  );
  await topDialog(page).getByRole('textbox', { name: 'Opportunity title' }).fill('Unsaved title');
  await page.keyboard.press('Escape');
  const discard = page.getByRole('alertdialog', { name: 'Discard changes?' });
  await expect(button(discard, 'Cancel')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(topDialog(page).getByRole('textbox', { name: 'Opportunity title' })).toHaveValue(
    'Unsaved title',
  );
  await page.keyboard.press('Escape');
  await button(discard, 'Discard').press('Enter');
  await expect(button(page, 'New opportunity')).toBeFocused();
  await page.setViewportSize({ width: 800, height: 900 });
  await expect(page.locator('.kpis')).toHaveCSS(
    'grid-template-columns',
    /^\d+(\.\d+)?px \d+(\.\d+)?px$/,
  );
});
