import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { seedCrm } from '../src/app/data-access/fictional-seed';
import type { CrmData } from '../src/app/domain/crm';
import { auditAccessibility } from './audit-accessibility';

const today = '2026-01-15';
const kpi = (page: Page, label: string) =>
  page.locator('.kpi').filter({ hasText: label }).locator('strong');

async function load(page: Page, path: string, data?: CrmData) {
  await page.clock.setFixedTime(new Date(2026, 0, 15, 12));
  if (data) {
    await page.addInitScript(
      (snapshot) => {
        if (!localStorage.getItem('relay-crm-angular-v1')) {
          localStorage.setItem('relay-crm-angular-v1', JSON.stringify(snapshot));
        }
      },
      { ...data, version: 1 },
    );
  }
  await page.goto(path);
}

async function exportRows(page: Page) {
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('relay-crm-report.csv');
  return (await readFile(await download.path(), 'utf8'))
    .split('\r\n')
    .map((line) => line.split(',').map((cell) => cell.slice(1, -1)));
}

for (const width of [390, 800, 801, 1440]) {
  test(`M08-01: Overview restores visible keyboard focus at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await load(page, '/overview');
    // Check the actual button even while Material hides the background from the accessibility tree.
    const opportunity = page
      .getByText('Northline Group expansion', { exact: true })
      .and(page.locator('button'));
    const detail = page.getByRole('dialog', { name: /Northline Group expansion/ });
    const stage = detail.getByRole('group', { name: 'Change stage' });
    const won = stage.getByRole('button', { name: 'Won', exact: true });
    const proposal = stage.getByRole('button', { name: 'Proposal', exact: true });

    await opportunity.press('Enter');
    await won.press('Enter');
    await expect(opportunity).toHaveCount(0);
    await proposal.press('Enter');
    await expect(proposal).toHaveAttribute('aria-pressed', 'true');
    await expect(opportunity).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();
    await expect(opportunity).toBeFocused();
    await expect(opportunity.and(page.locator(':focus-visible'))).toBeInViewport();

    await page.keyboard.press('Enter');
    await won.press('Enter');
    await expect(opportunity).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();
    const pipeline = page.getByRole('link', { name: 'Open pipeline' });
    await expect(pipeline).toBeFocused();
    await expect(pipeline.and(page.locator(':focus-visible'))).toBeInViewport();
  });

  test(`M08-02: Overview and Reports KPI grids at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await load(page, '/overview');
    const cards = page.locator('app-dashboard-kpis .kpi');
    for (const screen of ['Overview', 'Reports']) {
      await expect(page.getByRole('heading', { name: screen, level: 1 })).toBeVisible();
      await expect(cards).toHaveCount(4);
      const columns = await cards.evaluateAll((elements) => {
        const firstRowTop = elements[0].getBoundingClientRect().top;
        return elements.filter((element) => element.getBoundingClientRect().top === firstRowTop)
          .length;
      });
      expect(columns).toBe(width <= 800 ? 2 : 4);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await auditAccessibility(page);
      if (screen === 'Overview') {
        await page
          .getByRole('region', { name: 'Closing performance' })
          .getByRole('link', { name: 'Reports' })
          .click();
      }
    }
  });
}

test('AC-01: first-use Overview and seeded Reports agree with the CSV', async ({ page }) => {
  await load(page, '/overview');
  await expect(kpi(page, 'Open pipeline')).toHaveText('PHP 111,400.00');
  await expect(kpi(page, 'Weighted forecast')).toHaveText('PHP 52,700.00');
  await expect(kpi(page, 'Open deals')).toHaveText('6');
  await expect(kpi(page, 'Activities due')).toHaveText('3');
  const closing = page.getByRole('region', { name: 'Closing performance' });
  await expect(closing).toContainText('PHP 49,000.00');
  await expect(closing).toContainText('67%');
  await auditAccessibility(page);
  await closing.getByRole('link', { name: 'Reports' }).click();
  await expect(kpi(page, 'Weighted forecast')).toHaveText('PHP 52,700.00');
  await auditAccessibility(page);
  const [, ...rows] = await exportRows(page);
  expect(rows).toHaveLength(9);
  const total = rows.reduce((sum, row) => sum + BigInt(row[6].replace('.', '') || '0'), 0n);
  expect(total).toBe(5_270_000n);
  await page.getByRole('link', { name: 'Leads', exact: true }).click();
  await expect(page.getByText('PHP 75,500.00', { exact: true })).toBeVisible();
});

for (const currency of ['PHP', 'USD'] as const) {
  test(`AC-03/12: ${currency} UI and export share the owner selection`, async ({ page }) => {
    const data = seedCrm(today, currency);
    const [open, zero] = data.opportunities;
    const [, , , , , , won, , lost] = data.opportunities;
    await page.setViewportSize({ width: 390, height: 844 });
    // Audit the settled export toast rather than Material's changing animation opacity.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await load(page, '/reports', {
      ...data,
      opportunities: [
        { ...open, valueMinor: 10_050, probability: 50 },
        { ...zero, ownerId: null, valueMinor: 0, expectedCloseDate: '2026-02-01' },
        won,
        lost,
      ],
      activities: [],
      communications: [],
    });

    await expect(kpi(page, 'Open pipeline')).toHaveText(`${currency} 100.50`);
    await expect(kpi(page, 'Weighted forecast')).toHaveText(`${currency} 50.25`);
    await expect(kpi(page, 'Win rate')).toHaveText('50%');
    const months = page.getByRole('region', { name: 'Weighted forecast by close month' });
    await expect(months.getByRole('listitem')).toHaveText([
      `Jan 2026${currency} 50.25`,
      `Feb 2026${currency} 0.00`,
    ]);
    const outcomes = page.getByRole('region', { name: 'Opportunity outcomes' });
    await expect(outcomes.getByRole('listitem')).toHaveText([
      'New2',
      'Qualified0',
      'Proposal0',
      'Won1',
      'Lost1',
    ]);
    await expect(page.getByRole('row', { name: /Unassigned/ })).toContainText(`${currency} 0.00`);
    await auditAccessibility(page);

    const [header, ...rows] = await exportRows(page);
    expect(header).toEqual([
      'Opportunity',
      'Company',
      'Owner',
      'Stage',
      `Value ${currency}`,
      'Probability',
      `Weighted ${currency}`,
      'Close date',
    ]);
    expect(rows.map((row) => [row[3], row[4], row[6]])).toEqual([
      ['New', '100.50', '50.25'],
      ['New', '0.00', '0.00'],
      ['Won', '32000.00', ''],
      ['Lost', '12500.00', ''],
    ]);

    const filter = page.getByRole('combobox', { name: 'Salesperson filter' });
    await filter.focus();
    await filter.press('Home');
    await filter.press('ArrowDown');
    await filter.press('Enter');
    await expect(filter).toHaveValue('');
    await expect(kpi(page, 'Open pipeline')).toHaveText(`${currency} 0.00`);
    await expect(kpi(page, 'Weighted forecast')).toHaveText(`${currency} 0.00`);
    await expect(kpi(page, 'Win rate')).toHaveText('—');
    await expect(page.getByRole('table').getByRole('row')).toHaveCount(2);
    expect((await exportRows(page)).slice(1)).toEqual([rows[1]]);

    await filter.selectOption('owner:u1');
    await expect(kpi(page, 'Weighted forecast')).toHaveText(`${currency} 50.25`);
    expect((await exportRows(page)).slice(1)).toEqual([rows[0]]);
    await filter.selectOption('owner:u3');
    await expect(months.getByText('No matching records.')).toBeVisible();
    expect(await exportRows(page)).toEqual([header]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await expect(page.getByText('Export prepared.', { exact: true })).toBeVisible();
    await auditAccessibility(page);
  });

  test(`AC-25: ${currency} per-deal rounding reconciles across views and export`, async ({
    page,
  }) => {
    const data = seedCrm(today, currency);
    await load(page, '/overview', {
      ...data,
      activities: [],
      communications: [],
      opportunities: data.opportunities.slice(0, 3).map((record, index) => ({
        ...record,
        ownerId: index < 2 ? 'u1' : null,
        valueMinor: 1,
        probability: index < 2 ? 50 : 49,
        expectedCloseDate: '2026-01-31',
      })),
    });
    await expect(kpi(page, 'Weighted forecast')).toHaveText(`${currency} 0.02`);
    await page.getByRole('link', { name: 'Open pipeline' }).click();
    await expect(kpi(page, 'Weighted forecast')).toHaveText(`${currency} 0.02`);
    await page.getByRole('link', { name: 'Reports', exact: true }).click();
    await expect(kpi(page, 'Weighted forecast')).toHaveText(`${currency} 0.02`);
    await expect(
      page.getByRole('region', { name: 'Weighted forecast by close month' }),
    ).toContainText(`${currency} 0.02`);
    await expect(
      page
        .getByRole('row', { name: new RegExp(data.salespeople[0].name) })
        .getByRole('cell')
        .nth(3),
    ).toHaveText(`${currency} 0.02`);
    expect((await exportRows(page)).slice(1).map((row) => row[6])).toEqual([
      '0.01',
      '0.01',
      '0.00',
    ]);
    const assistantToggle = page.getByRole('button', { name: 'AI Assistant', exact: true });
    const assistant = page.getByRole('complementary', { name: 'AI Assistant' });
    if (!(await assistant.isVisible())) await assistantToggle.click();
    await assistant.getByRole('button', { name: 'Pipeline forecast', exact: true }).click();
    await expect(assistant.getByRole('log')).toContainText(
      `Probability-weighted forecast: ${currency} 0.02`,
    );
  });
}

test('AC-21: Overview limits and orders records and keeps its keyboard dialog links usable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const data = seedCrm(today, 'PHP');
  const activities = ['12', '15', '09', '14', '10', '11'].map((day) => ({
    ...data.activities[0],
    id: `fixture-${day}`,
    title: `Due on ${day}`,
    dueDate: `2026-01-${day}`,
  }));
  await load(page, '/overview', {
    ...data,
    activities: [...activities, ...data.activities.slice(3)],
  });

  const attention = page.getByRole('region', { name: 'Activities requiring attention' });
  await expect(attention.getByRole('button')).toHaveText([
    'Due on 09',
    'Due on 10',
    'Due on 11',
    'Due on 12',
    'Due on 14',
  ]);
  const top = page.getByRole('region', { name: 'Top open opportunities' });
  await expect(top.getByRole('button')).toHaveText([
    'Northline Group expansion',
    'Everhill Systems integration',
    'Harbor Studio renewal',
    'Pineworks service agreement',
  ]);
  await auditAccessibility(page);
  const opportunity = top.getByRole('button', { name: 'Harbor Studio renewal' });
  await opportunity.press('Enter');
  const detail = page.getByRole('dialog', { name: /Harbor Studio renewal/ });
  await expect(detail).toContainText('Evelyn Wu');
  await detail.getByRole('button', { name: 'Edit activity Due on 09' }).press('Enter');
  const activity = page.getByRole('dialog', { name: 'Edit activity' });
  await expect(activity.getByLabel('Activity title')).toHaveValue('Due on 09');
  await page.keyboard.press('Escape');
  await expect(activity).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(opportunity).toBeFocused();

  await attention.getByRole('button', { name: 'Due on 09' }).press('Enter');
  await activity.getByLabel('Due date').fill('2026-01-20');
  await activity.getByRole('button', { name: 'Save activity' }).press('Enter');
  const viewAll = attention.getByRole('link', { name: 'View all' });
  await expect(viewAll).toBeFocused();
  await expect(viewAll.and(page.locator(':focus-visible'))).toBeVisible();
  await expect(attention.getByRole('button', { name: 'Due on 15' })).toBeVisible();
  const northline = top.getByRole('button', { name: 'Northline Group expansion' });
  await northline.press('Enter');
  const northlineDialog = page.getByRole('dialog', { name: /Northline Group expansion/ });
  await northlineDialog.getByRole('button', { name: 'Won', exact: true }).press('Enter');
  await page.keyboard.press('Escape');
  await expect(northline).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Open pipeline' })).toBeFocused();

  await viewAll.press('Enter');
  await expect(page.getByLabel('Activity status')).toHaveValue('Due');
});
