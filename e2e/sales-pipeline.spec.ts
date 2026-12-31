import { expect, test, type Locator, type Page } from '@playwright/test';
import type { CrmData, Opportunity } from '../src/app/domain/crm';
import { auditAccessibility } from './audit-accessibility';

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
  // CDK needs pointer movement after crossing the drag-start threshold.
  await source.dragTo(target, { steps: 18, targetPosition: { x: 14, y: 18 } });
}

test('Pipeline button roles preserve keyboard selection and wrap stage actions on phones', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/pipeline');

  const view = page.getByRole('group', { name: 'Pipeline view' });
  const board = button(view, 'Board');
  const list = button(view, 'List');
  await expect(board).toHaveAttribute('aria-pressed', 'true');
  await expect(board).toHaveCSS('text-decoration-line', 'underline');
  await expect(board).toHaveCSS('background-color', 'rgb(117, 84, 109)');
  await board.focus();
  await page.keyboard.press('Tab');
  await expect(list).toBeFocused();
  await expect(list).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Space');
  await expect(list).toHaveAttribute('aria-pressed', 'true');
  await expect(board).toHaveAttribute('aria-pressed', 'false');
  await expect(board).toHaveCSS('text-decoration-line', 'none');

  const opener = button(page, 'Harbor Studio renewal');
  await opener.focus();
  await page.keyboard.press('Enter');
  const detail = page.getByRole('dialog');
  const stages = detail.getByRole('group', { name: 'Change stage' });
  await expect(button(stages, 'New')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(stages, 'New')).toHaveCSS('text-decoration-line', 'underline');
  await expect(detail.getByRole('button', { name: 'Close', exact: true })).toBeVisible();
  await expect(stages).toBeVisible();
  const layout = await stages.evaluate((group) => {
    const bounds = group.getBoundingClientRect();
    const buttons = Array.from(group.querySelectorAll('button'), (item) =>
      item.getBoundingClientRect(),
    );
    return {
      rows: new Set(buttons.map(({ top }) => Math.round(top))).size,
      fits: buttons.every(({ left, right }) => left >= bounds.left && right <= bounds.right),
    };
  });
  expect(layout.rows).toBeGreaterThan(1);
  expect(layout.fits).toBe(true);
  await auditAccessibility(page);

  await page.emulateMedia({ forcedColors: 'active' });
  await expect(button(stages, 'New')).toHaveCSS('text-decoration-line', 'underline');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
});

test('M05: board defaults, lane totals, sortable list, filtered KPIs and route-local Leads filters', async ({
  page,
}) => {
  await page.goto('/pipeline');
  const board = page.getByRole('region', { name: 'Pipeline board' });
  await expect(board.locator('h2')).toHaveText(['New', 'Qualified', 'Proposal', 'Won', 'Lost']);
  await expect(board.locator('.lane-head small')).toHaveText([
    '2 records · PHP 32,600.00',
    '2 records · PHP 46,800.00',
    '2 records · PHP 32,000.00',
    '2 records · PHP 49,000.00',
    '1 record · PHP 12,500.00',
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
  await expect(page.getByText('No opportunities match your filters.')).toBeVisible();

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

test('QA-02: desktop board paints the labeled probability bar teal at 1440px', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/pipeline');

  const title = 'Harbor Studio renewal';
  const board = page.getByRole('region', { name: 'Pipeline board' });
  const card = board.locator('article').filter({ has: button(page, title) });
  const progress = card.getByRole('progressbar', { name: `Win probability for ${title}` });
  await expect(progress).toHaveJSProperty('value', 15);
  await expect(progress).toHaveJSProperty('max', 100);
  await expect(card.getByText('15%', { exact: true })).toBeInViewport();

  const png = await progress.screenshot({ scale: 'css' });
  const [fill, track] = await page.evaluate(async (base64) => {
    const response = await fetch(`data:image/png;base64,${base64}`);
    const bitmap = await createImageBitmap(await response.blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('2d')!;
    context.drawImage(bitmap, 0, 0);
    const rgbAt = (fraction: number) =>
      Array.from(
        context.getImageData(Math.floor(bitmap.width * fraction), Math.floor(bitmap.height / 2), 1, 1)
          .data,
      ).slice(0, 3);
    return [rgbAt(0.075), rgbAt(0.5)];
  }, png.toString('base64'));
  expect(fill).toEqual([20, 123, 117]);
  expect(track).not.toEqual(fill);
  await auditAccessibility(page);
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
  const archiveConfirmation = page.getByRole('alertdialog', { name: 'Archive lead?', exact: true });
  await button(lead, 'Archive').click();
  await button(archiveConfirmation, 'Cancel').click();
  await expect(archiveConfirmation).toHaveCount(0);
  await expect(button(lead, 'Qualify lead')).toBeVisible();
  await button(lead, 'Archive').click();
  await button(archiveConfirmation, 'Archive').click();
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
    const opportunity = page
      .getByRole('dialog', { name: /Willow Partners referral/ })
      .filter({ has: button(page, 'Edit opportunity') });
    await expect(button(opportunity, 'Close')).toBeFocused();
    await page.keyboard.press('Escape');

    const record = button(page.getByRole('region', { name: 'Qualified', exact: true }), title);
    await expect(record).toBeFocused();
    await expect(record).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(opportunity).toBeVisible();
  });
}

test('QA-01: opening keeps keyboard focus inside opportunity details at 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/pipeline');

  const title = 'Harbor Studio renewal';
  const opener = button(page, title);
  const dialog = page.getByRole('dialog', { name: new RegExp(title) });
  const close = button(dialog, 'Close');
  const edit = button(dialog, 'Edit opportunity');
  await opener.press('Enter');
  await expect(close).toBeFocused();
  await expect(close).toBeInViewport();
  await page.keyboard.press('Tab');
  await expect(edit).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();

  // Give a control focus as soon as it mounts, before Material's opening animation completes.
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      const edit = document.querySelector<HTMLButtonElement>(
        '[role="dialog"] mat-dialog-content button',
      );
      if (!edit) return;
      observer.disconnect();
      edit.focus();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await opener.press('Enter');
  // Material hides the workspace from assistive technology after its opening focus pass.
  await expect(page.locator('app-root')).toHaveAttribute('aria-hidden', 'true');
  await expect(edit).toBeFocused();
  await auditAccessibility(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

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
  await expect(form).toHaveCount(0);
  await expect(button(page, 'Add opportunity in Lost')).toHaveCount(0);
  const loss = page
    .getByRole('dialog', { name: /^Mark opportunity lost/ })
    .filter({ has: page.getByRole('textbox', { name: 'Reason for loss', exact: true }) });
  await drag(page, 'Harbor Studio renewal', 'New', 'Lost');
  await expect(loss).toBeVisible();
  await expect(loss.getByRole('heading', { level: 2 })).toContainText('Harbor Studio renewal');
  await button(loss, 'Mark lost').click();
  await expect(loss.getByText('Reason for loss is required.')).toBeVisible();
  await button(loss, 'Cancel').click();
  await expect(loss).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'New', exact: true })).toContainText(
    'Harbor Studio renewal',
  );
  await button(page, 'Harbor Studio renewal').click();
  const renewal = page.getByRole('dialog', { name: /^Harbor Studio renewal\b/ });
  await button(renewal, 'Lost').click();
  await loss.getByRole('textbox', { name: 'Reason for loss' }).fill('  Budget paused  ');
  await button(loss, 'Mark lost').click();
  await expect(page.getByText(/Linked activities remain pending/)).toBeVisible();
  await expect(renewal).toContainText('Actual close');
  await expect(renewal).toContainText('0%');
  await expect(button(renewal, 'Delete opportunity')).toBeDisabled();
  const lost = (await readData(page)).opportunities.find(({ id }) => id === 'd1')!;
  expect(lost).toMatchObject({ stage: 'Lost', probability: 0, lossReason: 'Budget paused' });
  expect(lost.closedDate).not.toBeNull();
  expect((await readData(page)).activities.find(({ id }) => id === 'a1')?.status).toBe('Pending');

  await button(renewal, 'Won').click();
  await expect(renewal).toContainText('100%');
  await expect(renewal).toContainText('Stage changed: Lost → Won');
  await page.keyboard.press('Escape');

  await button(page, 'Direct draft').click();
  const deleteOpportunity = button(topDialog(page), 'Delete opportunity');
  await expect(deleteOpportunity).toHaveCSS('border-top-color', 'rgb(175, 44, 62)');
  await deleteOpportunity.focus();
  await page.keyboard.press('Enter');
  const confirmation = page.getByRole('alertdialog', { name: 'Delete opportunity?' });
  const confirmDelete = button(confirmation, 'Delete');
  await expect(button(confirmation, 'Cancel')).toBeFocused();
  await expect(confirmDelete).toHaveCSS('background-color', 'rgb(175, 44, 62)');
  await expect(confirmDelete).toHaveCSS('color', 'rgb(255, 255, 255)');
  await auditAccessibility(page);
  await page.keyboard.press('Enter');
  await expect(topDialog(page)).toContainText('Direct draft');
  await expect(deleteOpportunity).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(button(confirmation, 'Cancel')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(confirmDelete).toBeFocused();
  await page.keyboard.press('Enter');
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
