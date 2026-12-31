import { expect, test, type Page } from '@playwright/test';
import { seedCrm } from '../src/app/data-access/fictional-seed';
import type { CrmData } from '../src/app/domain/crm';
import { auditAccessibility } from './audit-accessibility';

const seed = seedCrm('2026-01-15', 'PHP');

async function loadFixture(page: Page, data: CrmData) {
  await page.clock.setFixedTime(new Date(2026, 0, 15, 12));
  await page.addInitScript(
    (snapshot) => {
      const key = 'relay-crm-angular-v1';
      if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(snapshot));
    },
    { ...data, version: 1 },
  );
}

const views = [
  {
    path: '/pipeline',
    subject: 'opportunities',
    record: 'Harbor Studio renewal',
    query: 'Harbor Studio renewal',
  },
  {
    path: '/leads',
    subject: 'leads',
    record: 'Willow Partners referral',
    query: 'Willow Partners referral',
  },
  { path: '/activities', subject: 'activities', record: 'Discovery call', query: 'Discovery call' },
  {
    path: '/contacts',
    subject: 'contacts',
    record: 'Evelyn Wu',
    query: 'Evelyn Wu',
    searchOnly: true,
  },
  {
    path: '/sales-teams',
    subject: 'team members',
    record: 'Jamie Lee',
    query: 'Jamie Lee',
    searchOnly: true,
  },
  {
    path: '/inbox',
    subject: 'communications',
    record: 'Discovery meeting notes',
    query: 'Discovery meeting notes',
  },
] as const;

for (const view of views) {
  test(`V2-AC-08/10: ${view.subject} can recover from a no-match search`, async ({ page }) => {
    await loadFixture(page, seed);
    await page.goto(view.path);
    const search = page.getByRole('searchbox');
    const clear = page.getByRole('button', {
      name: 'searchOnly' in view ? 'Clear search' : 'Clear filters',
      exact: true,
    });
    const record = page.getByText(view.record, { exact: true }).first();
    await search.fill(view.query);
    await expect(record).toBeVisible();
    await expect(clear).toBeVisible();

    await search.fill('impossible-workspace-query');
    const reason = 'searchOnly' in view ? 'your search' : 'your filters';
    await expect(
      page.getByText(`No ${view.subject} match ${reason}.`, { exact: true }),
    ).toBeVisible();
    await auditAccessibility(page);
    await clear.press('Enter');
    await expect(search).toBeFocused();
    await expect(search).toHaveValue('');
    await expect(clear).toHaveCount(0);
    await expect(record).toBeVisible();
    await auditAccessibility(page);

    await search.fill('temporary-workspace-query');
    await page.reload();
    await expect(search).toHaveValue('');
    await expect(record).toBeVisible();
  });
}

test('V2-AC-08: Pipeline preserves List and sorting and restores its filtered metrics', async ({
  page,
}) => {
  await loadFixture(page, seed);
  await page.goto('/pipeline');
  await page.getByRole('searchbox').fill('Harbor Studio renewal');
  const board = page.getByRole('region', { name: 'Pipeline board' });
  await expect(board.getByRole('region', { name: 'Qualified' })).toContainText('No opportunities.');
  await expect(page.getByText('No opportunities match your filters.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear filters' }).press('Enter');
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await page.getByRole('columnheader', { name: 'Value', exact: true }).click();
  const table = page.getByRole('table', { name: 'Opportunities' });
  const firstRecord = table.locator('tbody tr').first();
  await expect(firstRecord).toContainText('Blueport Works consultation');
  await page.getByLabel('Opportunity salesperson').selectOption('u1');
  await page.getByLabel('Stage filter').selectOption('Proposal');
  await expect(page.getByText('No opportunities match your filters.')).toBeVisible();
  await expect(table.locator('tbody tr')).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear filters' }).press('Enter');
  await expect(page.getByLabel('Stage filter')).toHaveValue('all');
  await expect(page.getByLabel('Opportunity salesperson')).toHaveValue('all');
  await expect(firstRecord).toContainText('Blueport Works consultation');
  await expect(table.locator('tbody tr')).toHaveCount(9);
  await expect(page.getByText('PHP 52,700.00', { exact: true })).toBeVisible();
});

test('V2-AC-08: Activities clears to All but reloads to Pending', async ({ page }) => {
  await loadFixture(page, {
    ...seed,
    activities: seed.activities.filter(({ status }) => status === 'Done'),
  });
  await page.goto('/activities');
  const status = page.getByLabel('Activity status');
  await expect(status).toHaveValue('Pending');
  await expect(page.getByText('No pending activities.')).toBeVisible();
  await status.selectOption('Due');
  await expect(page.getByText('No due activities.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(status).toHaveValue('All');
  await expect(page.getByRole('searchbox')).toBeFocused();
  await expect(page.getByText('Initial contact', { exact: true })).toBeVisible();
  await expect(page.locator('.kpi').filter({ hasText: 'Completed' }).locator('strong')).toHaveText(
    '1',
  );
  await page.reload();
  await expect(status).toHaveValue('Pending');
  await expect(page.getByText('No pending activities.')).toBeVisible();
});

test('V2-AC-08/10: Reports clears an empty owner selection', async ({ page }) => {
  await loadFixture(page, seed);
  await page.goto('/reports');
  const owner = page.getByLabel('Salesperson filter');
  await owner.selectOption({ label: 'Unassigned' });
  await expect(page.getByText('No opportunities match this salesperson filter.')).toBeVisible();
  await auditAccessibility(page);
  await page.getByRole('button', { name: 'Clear filters' }).press('Space');
  await expect(owner).toBeFocused();
  await expect(owner).toHaveValue('all');
  await expect(page.getByText('PHP 52,700.00', { exact: true }).first()).toBeVisible();
  await auditAccessibility(page);
});

test('V2-AC-08: genuinely empty workspaces retain their existing actions', async ({ page }) => {
  await loadFixture(page, {
    ...seed,
    contacts: [],
    salespeople: [],
    leads: [],
    opportunities: [],
    activities: [],
    communications: [],
  });
  const workspaces = [
    ['/pipeline', 'No opportunities yet.', 'New opportunity'],
    ['/leads', 'No leads yet.', 'New lead'],
    ['/activities', 'No activities yet.', 'Schedule activity'],
    ['/contacts', 'No contacts yet.', 'New contact'],
    ['/sales-teams', 'No team members yet.', 'Add salesperson'],
    ['/inbox', 'No communications yet.', 'Log communication'],
    ['/reports', 'No opportunities yet.', 'Export CSV'],
  ] as const;
  for (const [path, message, action] of workspaces) {
    await page.goto(path);
    await expect(page.getByText(message, { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: action, exact: true })).toBeEnabled();
    if (path === '/pipeline') {
      await expect(
        page.getByRole('region', { name: 'Pipeline board' }).locator('.lane'),
      ).toHaveCount(5);
    }
  }
});

for (const width of [320, 768, 1440]) {
  test(`V2-AC-09: Pipeline toolbar and edge actions are reachable at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await loadFixture(page, {
      ...seed,
      salespeople: seed.salespeople.map((person) => ({
        ...person,
        name: person.name + ' – Regional Commercial Account Management',
      })),
    });
    await page.goto('/pipeline');
    const workspace = page.getByRole('main');
    const search = workspace.getByRole('searchbox');
    const clear = workspace.getByRole('button', { name: 'Clear filters' });
    const newOpportunity = workspace.getByRole('button', { name: 'New opportunity' });
    const list = workspace.getByRole('button', { name: 'List', exact: true });
    const board = workspace.getByRole('button', { name: 'Board', exact: true });
    await search.fill('unmatched');
    await expect(clear).toBeInViewport();
    await clear.press('Space');
    await expect(search).toBeFocused();
    await expect(newOpportunity).toBeInViewport();
    await expect(board).toBeInViewport();
    await list.press('Enter');
    const rightmostAction = workspace.getByRole('button', {
      name: 'Edit opportunity Harbor Studio renewal',
    });
    await rightmostAction.scrollIntoViewIfNeeded();
    await expect(rightmostAction).toBeInViewport();
    await rightmostAction.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(rightmostAction).toBeFocused();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
  });
}
