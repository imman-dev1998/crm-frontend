import { expect, test, type Page } from '@playwright/test';
import { seedCrm } from '../src/app/data-access/fictional-seed';
import type { Activity } from '../src/app/domain/crm';

const day = '2026-01-15';
const key = 'relay-crm-angular-v1';
const sidebar = (page: Page, count: number) =>
  page.getByRole('link', { name: `Activities, ${count} pending`, exact: true });
const notification = (page: Page, count: number) =>
  page.getByRole('link', { name: `Due activities: ${count}`, exact: true });
const row = (page: Page, title: string) => page.getByRole('row').filter({ hasText: title });

async function loadCrm(page: Page, activities: Activity[], path = '/pipeline') {
  await page.clock.install({ time: new Date(2026, 0, 15, 12) });
  const data = { version: 1, ...seedCrm(day, 'PHP'), leads: [], communications: [], activities };
  await page.addInitScript(
    ({ key, data }) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(data));
    },
    { key, data },
  );
  await page.goto(path);
}

function task(title: string, dueDate: string, opportunityId: string | null = null): Activity {
  return {
    id: title,
    title,
    dueDate,
    opportunityId,
    ownerId: null,
    type: 'Task',
    status: 'Pending',
    notes: '',
    completedDate: null,
  };
}

test('AC-10: scheduling, due notification, completion, reopening and focus refresh', async ({
  page,
}) => {
  await loadCrm(page, [], '/activities');
  const schedule = page.getByRole('button', { name: 'Schedule activity' });
  for (const [title, dueDate] of [
    ['Yesterday task', '2026-01-14'],
    ['Today task', day],
    ['Tomorrow task', '2026-01-16'],
  ]) {
    await schedule.click();
    const dialog = page.getByRole('dialog', { name: 'Schedule activity' });
    await expect(dialog.getByLabel('Due date')).toHaveValue('2026-01-16');
    const save = dialog.getByRole('button', { name: 'Save activity' });
    if (title === 'Yesterday task') {
      await save.click();
      await expect(dialog.getByText('Activity title is required.')).toBeVisible();
    }
    await dialog.getByLabel('Activity title').fill(title);
    await dialog.getByLabel('Due date').fill(dueDate);
    await dialog.getByLabel('Assigned to').selectOption('');
    await save.click();
    await expect(dialog).toBeHidden();
  }

  await expect(sidebar(page, 3)).toBeVisible();
  await notification(page, 2).click();
  const status = page.getByLabel('Activity status');
  await expect(status).toHaveValue('Due');
  await expect(row(page, 'Tomorrow task')).toHaveCount(0);
  await row(page, 'Today task').getByRole('button', { name: 'Done: Today task' }).press('Enter');
  await expect(page.getByRole('searchbox')).toBeFocused();
  await expect(sidebar(page, 2)).toBeVisible();
  await expect(notification(page, 1)).toBeVisible();
  await status.selectOption('Done');
  await row(page, 'Today task').getByRole('button', { name: 'Reopen: Today task' }).click();
  await expect(sidebar(page, 3)).toBeVisible();
  await notification(page, 2).click();
  await expect(row(page, 'Today task')).toContainText('Due today');

  await page.clock.setSystemTime(new Date(2026, 0, 16, 8));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(notification(page, 3)).toBeVisible();
  await expect(row(page, 'Today task')).toContainText('Overdue');
  await expect(row(page, 'Tomorrow task')).toContainText('Due today');
  await page.reload();
  await expect(status).toHaveValue('Pending');
  await expect(page.getByRole('table', { name: 'Activities' }).locator('tbody tr')).toHaveCount(3);
});

test('M06-01: keyboard edit restores visible focus from the Due list', async ({ page }) => {
  await loadCrm(page, [task('Due follow-up', day)]);
  await notification(page, 1).press('Enter');
  await expect(page.getByLabel('Activity status')).toHaveValue('Due');

  const activity = row(page, 'Due follow-up');
  const opener = activity.getByRole('button', { name: 'Edit activity Due follow-up' });
  const dialog = page.getByRole('dialog', { name: 'Edit activity' });
  const save = dialog.getByRole('button', { name: 'Save activity' });

  await opener.press('Enter');
  await dialog.getByLabel('Notes').press('A');
  await save.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(activity).toBeVisible();
  await expect(opener).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(dialog.getByLabel('Notes')).toHaveValue('A');
  await dialog.getByLabel('Due date').fill('2026-01-16');
  await save.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(activity).toHaveCount(0);

  const search = page.getByRole('searchbox', { name: 'Search activities' });
  await expect(search).toBeFocused();
  await expect(search.and(page.locator(':focus-visible'))).toBeVisible();
  const searchField = page.locator('label.search').filter({ has: search });
  await expect(searchField).toHaveCSS('outline-style', 'solid');
  await expect(searchField).toHaveCSS('outline-width', '2px');
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Activity status')).toBeFocused();
});

test('AC-26: Pipeline follows matching opportunities and global due includes general work', async ({
  page,
}) => {
  await loadCrm(page, [
    task('Linked overdue', '2026-01-14', 'd1'),
    task('Linked today', day, 'd1'),
    task('Other due', day, 'd8'),
    task('General overdue', '2026-01-14'),
    { ...task('Done task', day, 'd1'), status: 'Done', completedDate: day },
    task('Future task', '2026-01-16', 'd1'),
  ]);
  const kpi = page.locator('.kpi').filter({ hasText: 'Activities due' }).locator('strong');
  const search = page.getByRole('searchbox', { name: 'Search opportunities' });
  await expect(kpi).toHaveText('3');
  await search.fill('Harbor Studio renewal');
  await expect(kpi).toHaveText('2');
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await expect(kpi).toHaveText('2');
  await search.fill('No matching title');
  await expect(kpi).toHaveText('0');
  await search.clear();
  await expect(kpi).toHaveText('3');
  await page.getByLabel('Stage filter').selectOption('Won');
  await expect(kpi).toHaveText('1');
  await notification(page, 4).click();
  for (const title of ['Linked overdue', 'Linked today', 'Other due', 'General overdue']) {
    await expect(row(page, title)).toBeVisible();
  }
  await expect(page.getByRole('table', { name: 'Activities' }).locator('tbody tr')).toHaveCount(4);
});

test('AC-08/21: closing preserves pending work and a completed activity blocks deletion', async ({
  page,
}) => {
  await loadCrm(page, [task('Renewal follow-up', day, 'd1')], '/activities');
  await row(page, 'Renewal follow-up')
    .getByRole('button', { name: 'Harbor Studio renewal' })
    .click();
  const dialog = page.getByRole('dialog', { name: /Harbor Studio renewal/ });
  await dialog.getByRole('button', { name: 'Won', exact: true }).click();
  await expect(page.getByText(/Linked activities remain pending/)).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Done: Renewal follow-up' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Done: Renewal follow-up' }).click();
  await expect(dialog.getByRole('button', { name: 'Delete opportunity' })).toBeDisabled();
  await expect(page.locator('.activity-notification')).toHaveAttribute(
    'aria-label',
    'Due activities: 0',
  );
  await dialog.getByRole('button', { name: 'Reopen: Renewal follow-up' }).click();
  await expect(page.locator('.activity-notification')).toHaveAttribute(
    'aria-label',
    'Due activities: 1',
  );
  await dialog.getByRole('button', { name: 'Schedule activity' }).click();
  const form = page.getByRole('dialog', { name: 'Schedule activity' });
  await expect(form.getByLabel('Related opportunity')).toHaveValue('d1');
  await form.getByLabel('Activity title').fill('Next call');
  await form.getByRole('button', { name: 'Save activity' }).click();
  await expect(dialog.getByRole('button', { name: 'Edit activity Next call' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await row(page, 'Next call').getByRole('button', { name: 'Edit activity Next call' }).click();
  await page.getByLabel('Activity title').fill('Draft only');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Discard', exact: true }).click();
  await expect(row(page, 'Next call')).toBeVisible();
  await row(page, 'Next call').getByRole('button', { name: 'Delete activity Next call' }).click();
  await page
    .getByRole('alertdialog', { name: 'Delete activity?' })
    .getByRole('button', { name: 'Delete', exact: true })
    .click();
  await expect(row(page, 'Next call')).toHaveCount(0);
});

for (const width of [1440, 800, 390]) {
  test(`Activities fits and supports keyboard dialog actions at ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 900 });
    await loadCrm(page, [task('Follow-up', day)], '/activities');
    const schedule = page.getByRole('button', { name: 'Schedule activity' });
    const list = page.getByRole('region', { name: 'Activity list' });
    expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    if (width < 840) {
      expect(await list.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(
        true,
      );
    }
    await auditAccessibility(page);
    await schedule.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Schedule activity' });
    await expect(dialog.getByLabel('Activity title')).toBeFocused();
    await auditAccessibility(page);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(schedule).toBeFocused();
  });
}

async function auditAccessibility(page: Page) {
  const axePath = process.env['CRM_AXE_PATH'];
  if (!axePath) return;
  await page.addScriptTag({ path: axePath });
  const violations = await page.evaluate(async () => {
    const axe = (
      window as unknown as {
        axe: { run(options: { runOnly: string[] }): Promise<{ violations: unknown[] }> };
      }
    ).axe;
    return (await axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }))
      .violations;
  });
  expect(violations).toEqual([]);
}
