import { readFile } from 'node:fs/promises';
import { expect, test as base, type Locator, type Page, type Request } from '@playwright/test';
import { seedCrm } from '../src/app/data-access/fictional-seed';
import type { CrmData } from '../src/app/domain/crm';
import { auditAccessibility } from './audit-accessibility';

const today = '2026-01-15';
const button = (scope: Page | Locator, name: string) =>
  scope.getByRole('button', { name, exact: true });
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true });
const storageKey = 'relay-crm-angular-v1';
const readData = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!) as CrmData, storageKey);

const test = base.extend<{ monitorOutboundRequests: void }>({
  monitorOutboundRequests: [
    async ({ context, baseURL }, use) => {
      const appOrigin = new URL(baseURL!).origin;
      const outbound: string[] = [];
      const recordRequest = (request: Request) => {
        const url = new URL(request.url());
        if ((url.protocol === 'http:' || url.protocol === 'https:') && url.origin !== appOrigin) {
          outbound.push(`${request.method()} ${url.href}`);
        }
      };

      context.on('request', recordRequest);
      await use();
      context.off('request', recordRequest);
      expect(outbound, 'Assistant workflows must not make outbound HTTP requests').toEqual([]);
    },
    { auto: true },
  ],
});

async function load(page: Page, path: string, data = seedCrm(today, 'PHP')) {
  await page.clock.setFixedTime(new Date(2026, 0, 15, 12));
  await page.addInitScript(
    ({ key, data }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify({ ...data, version: 1 }));
    },
    { key: storageKey, data },
  );
  await page.goto(path);
}

async function openAssistant(page: Page) {
  const panel = page.getByRole('complementary', { name: 'AI Assistant' });
  if (!(await panel.isVisible())) await button(page, 'AI Assistant').press('Enter');
  await expect(panel).toBeVisible();
  return panel;
}

async function ask(panel: Locator, text: string) {
  const message = panel.getByRole('textbox', { name: 'Message', exact: true });
  await message.fill(text);
  await message.press('Enter');
}

test('AC-14: draft an open deal by default and require a choice for a company with several deals', async ({
  page,
}) => {
  const data = seedCrm(today, 'PHP');
  const first = data.opportunities[0];
  const other = { ...first, id: 'harbor-pilot', title: 'Harbor Studio pilot' };
  const closed = data.opportunities[6];
  await load(page, '/pipeline', {
    ...data,
    opportunities: [...data.opportunities, other],
    activities: [
      { ...data.activities[0], opportunityId: closed.id, dueDate: '2026-01-10', status: 'Pending' },
      { ...data.activities[1], opportunityId: first.id, dueDate: today, status: 'Pending' },
    ],
  });
  const panel = await openAssistant(page);
  const review = dialog(page, 'Log communication');
  await ask(panel, 'Draft a follow-up');
  await expect(review.getByLabel('Related opportunity')).toHaveValue(first.id);
  await expect(review.getByLabel('Type', { exact: true })).toHaveValue('Email');
  await expect(review.getByLabel('Subject')).toHaveValue(`Follow-up: ${first.title}`);
  await expect(review.getByLabel('Subject')).toBeFocused();
  await button(review, 'Cancel').press('Enter');
  await expect(review).toBeHidden();
  await expect(panel.getByRole('textbox', { name: 'Message' })).toBeFocused();
  expect((await readData(page)).communications).toEqual(data.communications);

  await ask(panel, 'Tell me about Harbor Studio');
  const choice = panel.getByLabel('Opportunity', { exact: true });
  await expect(choice).toBeFocused();
  await expect(choice.getByRole('option')).toHaveCount(3);
  await choice.selectOption(other.id);
  await button(panel, 'Continue').press('Enter');
  await expect(panel.getByRole('log')).toContainText(/Harbor Studio pilot\s+Stage: New/);

  await ask(panel, 'Draft an email for Harbor Studio');
  await expect(review).toBeHidden();
  await expect(choice).toBeFocused();
  await choice.selectOption(other.id);
  await button(panel, 'Continue').press('Enter');
  await expect(review.getByLabel('Related opportunity')).toHaveValue(other.id);
  await expect(review.getByLabel('Subject')).toHaveValue(`Follow-up: ${other.title}`);
  await expect(review.getByLabel('Message / notes')).toHaveValue(/Harbor Studio pilot/);
  await review.getByLabel('Subject').fill(' ');
  await button(review, 'Confirm and log').click();
  await expect(review.getByText('Subject is required.')).toBeVisible();
  expect((await readData(page)).communications).toEqual(data.communications);
  await review.getByLabel('Subject').fill('Pilot next steps');
  await review.getByLabel('Message / notes').fill('Edited before saving.');
  await button(review, 'Confirm and log').press('Enter');
  await expect(review).toBeHidden();
  expect((await readData(page)).communications).toEqual([
    expect.objectContaining({
      type: 'Email',
      status: 'Simulated sent',
      opportunityId: other.id,
      subject: 'Pilot next steps',
      body: 'Edited before saving.',
    }),
    ...data.communications,
  ]);

  await ask(panel, `Draft an email for ${closed.title}`);
  await expect(review).toBeHidden();
  await choice.selectOption(closed.id);
  await button(panel, 'Continue').press('Enter');
  await expect(review.getByLabel('Related opportunity')).toHaveValue(closed.id);
  await button(review, 'Cancel').click();
});

test('CR-M10-01: a shared company and deal title requires a choice', async ({ page }) => {
  const data = seedCrm(today, 'PHP');
  const [first, ...otherDeals] = data.opportunities;
  const sharedTitle = { ...first, title: 'Harbor Studio' };
  const pilot = { ...first, id: 'harbor-pilot', title: 'Harbor Studio pilot' };
  await load(page, '/pipeline', { ...data, opportunities: [sharedTitle, pilot, ...otherDeals] });
  const panel = await openAssistant(page);
  const choice = panel.getByLabel('Opportunity', { exact: true });

  await ask(panel, 'Tell me about Harbor Studio');
  await expect(choice).toBeFocused();
  await expect(choice.getByRole('option')).toHaveCount(3);
  await choice.selectOption(sharedTitle.id);
  await button(panel, 'Continue').press('Enter');
  await expect(panel.getByRole('log')).toContainText(/Harbor Studio\s+Stage: New/);

  await ask(panel, `Draft an email for ${pilot.title}`);
  const review = dialog(page, 'Log communication');
  await expect(review.getByLabel('Related opportunity')).toHaveValue(pilot.id);
  await expect(choice).toHaveCount(0);
  await button(review, 'Cancel').press('Enter');
  expect((await readData(page)).communications).toEqual(data.communications);
});

for (const [company, request] of [
  ['Human Systems', 'Can a human help with Human Systems?'],
  ['Agent', 'Can I speak to an agent?'],
  ['Agent', 'I would like to speak to an agent.'],
  ['Agent', 'Can I speak to an agent about my renewal?'],
]) {
  test(`CR-M10-02: handoff review for "${request}"`, async ({ page }) => {
    const data = seedCrm(today, 'PHP');
    const [first, ...otherContacts] = data.contacts;
    await load(page, '/pipeline', {
      ...data,
      contacts: [{ ...first, company }, ...otherContacts],
    });
    const panel = await openAssistant(page);
    const handoff = dialog(page, 'Request human assistance');

    await ask(panel, `Tell me about ${company}`);
    await expect(panel.getByRole('log')).toContainText(/Harbor Studio renewal\s+Stage: New/);
    await expect(handoff).toBeHidden();

    await ask(panel, request);
    await expect(handoff).toBeVisible();
    await expect(handoff.getByLabel('Request details')).toHaveValue(request);
    await expect(handoff.getByRole('textbox', { name: 'Subject' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(handoff.getByRole('combobox', { name: 'Assigned salesperson' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(handoff.getByRole('textbox', { name: 'Request details' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(button(handoff, 'Cancel')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(handoff).toBeHidden();
    expect((await readData(page)).communications).toEqual(data.communications);
  });
}

test('CR-M10-02: distinguish direct title selection from an explicit handoff request', async ({
  page,
}) => {
  const data = seedCrm(today, 'PHP');
  const [first, ...otherDeals] = data.opportunities;
  const [contact, ...otherContacts] = data.contacts;
  const renewal = { ...first, title: 'Speak to an Agent About Renewal' };
  const pilot = { ...first, id: 'agent-pilot', title: 'Agent pilot' };
  await load(page, '/pipeline', {
    ...data,
    contacts: [{ ...contact, company: 'Agent' }, ...otherContacts],
    opportunities: [renewal, pilot, ...otherDeals],
  });
  const panel = await openAssistant(page);
  const handoff = dialog(page, 'Request human assistance');
  const draft = dialog(page, 'Log communication');
  const choice = panel.getByLabel('Opportunity', { exact: true });

  await ask(panel, renewal.title);
  await expect(panel.getByRole('log')).toContainText(
    /Speak to an Agent About Renewal\s+Stage: New/,
  );
  await expect(choice).toHaveCount(0);
  await expect(handoff).toBeHidden();

  await ask(panel, `Draft an email for ${renewal.title}`);
  await expect(draft.getByLabel('Related opportunity')).toHaveValue(renewal.id);
  await expect(choice).toHaveCount(0);
  await expect(handoff).toBeHidden();
  await button(draft, 'Cancel').press('Enter');
  await expect(draft).toBeHidden();
  expect((await readData(page)).communications).toEqual(data.communications);

  for (const request of [
    `Can an agent help with ${renewal.title}?`,
    'Can I speak to an agent about renewal?',
  ]) {
    await ask(panel, request);
    await expect(handoff).toBeVisible();
    await expect(handoff.getByLabel('Request details')).toHaveValue(request);
    await button(handoff, 'Cancel').press('Enter');
    await expect(handoff).toBeHidden();
    expect((await readData(page)).communications).toEqual(data.communications);
  }
});

test('AC-14: Guided uses existing forms and guards drafts from Reports and Settings', async ({
  page,
}) => {
  const data = seedCrm(today, 'PHP');
  await load(page, '/pipeline', data);
  const nav = page.getByRole('navigation', { name: 'Workspace' });
  const panel = await openAssistant(page);
  await button(panel, 'Guided').click();
  await expect(panel.getByRole('textbox', { name: 'Message' })).toHaveCount(0);
  const reports = nav.getByRole('link', { name: 'Reports', exact: true });
  const settings = page.getByRole('link', { name: 'Settings', exact: true });
  for (const [link, path, action, field] of [
    [reports, 'reports', 'Create contact', 'Company'],
    [settings, 'settings', 'Create a lead', 'Lead title'],
  ] as const) {
    await link.click();
    await button(panel, action).press('Enter');
    const input = page.getByRole('dialog').getByLabel(field, { exact: true });
    await input.fill('Discard this draft');
    await page.goBack();
    const discard = page.getByRole('alertdialog', { name: 'Discard changes?' });
    await button(discard, 'Cancel').click();
    await expect(page).toHaveURL(new RegExp('/' + path + '$'));
    await expect(input).toHaveValue('Discard this draft');
    await page.goBack();
    await button(discard, 'Discard').click();
    await expect(page).toHaveURL(/\/pipeline$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  const schedule = button(panel, 'Schedule activity');
  await schedule.press('Enter');
  const activity = page.getByRole('dialog');
  await expect(activity.getByLabel('Activity title')).toBeFocused();
  await button(activity, 'Cancel').press('Enter');
  await expect(schedule).toBeFocused();
  const saved = await readData(page);
  expect(saved.contacts).toEqual(data.contacts);
  expect(saved.leads).toEqual(data.leads);
  expect(saved.activities).toEqual(data.activities);
  await button(panel, 'Schedule activity').press('Enter');
  await activity.getByLabel('Activity title').fill('Guided follow-up activity');
  await activity.getByRole('button', { name: /^(Save|Schedule)/ }).click();
  await expect(activity).toBeHidden();
  expect((await readData(page)).activities).toContainEqual(
    expect.objectContaining({ title: 'Guided follow-up activity', status: 'Pending' }),
  );
});

test('AC-15: confirmed local handoff is visible in Inbox and preserves its original assignment', async ({
  page,
}) => {
  const data = seedCrm(today, 'USD');
  await load(page, '/sales-teams', data);
  const panel = await openAssistant(page);
  const handoff = dialog(page, 'Request human assistance');
  await button(panel, 'Hand off to human').press('Enter');
  await button(handoff, 'Confirm handoff').click();
  await expect(handoff.getByText('Request details is required.')).toBeVisible();
  await button(handoff, 'Cancel').press('Enter');
  await expect(handoff).toBeHidden();
  expect((await readData(page)).communications).toEqual(data.communications);

  await button(panel, 'Human').click();
  await ask(panel, 'Please review the proposal.');
  await expect(handoff.getByLabel('Request details')).toHaveValue('Please review the proposal.');
  await handoff.getByLabel('Assigned salesperson').selectOption('u2');
  await handoff.getByLabel('Subject').fill('Review proposal');
  await button(handoff, 'Confirm handoff').press('Enter');
  await expect(handoff).toBeHidden();
  await expect(page.getByRole('link', { name: 'Inbox, 2 open or unread' })).toBeVisible();
  await button(page, 'Edit Morgan Kim').click();
  await page.getByLabel('Full name').fill('Morgan Park');
  await button(page, 'Save').click();
  await expect(button(page, 'Edit Morgan Park')).toBeVisible();
  await button(panel, 'Open Inbox').press('Enter');
  await expect(page).toHaveURL(/\/inbox$/);

  await button(page, 'Review proposal').click();
  const detail = page.getByRole('dialog', { name: /Review proposal/ });
  await expect(detail).toContainText('Morgan Kim');
  await expect(detail).toContainText('Open');
  await button(detail, 'Resolve handoff').click();
  await expect(detail).toBeHidden();
  await expect(page.getByRole('link', { name: 'Inbox, 1 open or unread' })).toBeVisible();
  await button(page, 'Review proposal').click();
  await expect(detail).toContainText('Resolved');
  await expect(detail).toContainText('Morgan Kim');
  await expect(button(detail, 'Resolve handoff')).toHaveCount(0);
  expect((await readData(page)).communications).toEqual([
    expect.objectContaining({
      type: 'Handoff',
      ownerId: 'u2',
      ownerName: 'Morgan Kim',
      status: 'Resolved',
    }),
    ...data.communications,
  ]);
});

test('AC-17/22: persisted USD chat caps at 60 messages and resets only after confirmation', async ({
  page,
}) => {
  const data = seedCrm(today, 'USD');
  const messages = Array.from({ length: 59 }, (_, index) => ({
    role: 'user' as const,
    text: `Existing message ${index}`,
  }));
  await load(page, '/settings', { ...data, assistant: { mode: 'ai', messages } });
  const panel = await openAssistant(page);
  await panel.getByRole('textbox', { name: 'Message' }).fill('Pipeline forecast');
  await button(panel, 'Send message').click();
  await expect(panel.getByRole('log')).toContainText('Probability-weighted forecast: USD');
  await button(panel, 'Human').click();
  const saved = await readData(page);
  expect(saved.assistant.mode).toBe('human');
  expect(saved.assistant.messages).toHaveLength(60);
  expect(saved.assistant.messages.slice(0, 58)).toEqual(messages.slice(1));
  await page.reload();
  await openAssistant(page);
  await expect(button(panel, 'Human')).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.getByRole('log')).toContainText('Probability-weighted forecast: USD');
  const downloading = page.waitForEvent('download');
  await button(page, 'Export backup').click();
  const download = await downloading;
  const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(exported).toMatchObject({ currency: 'USD', assistant: saved.assistant });

  const reset = button(page, 'Reset data');
  const confirm = page.getByRole('alertdialog');
  await reset.click();
  await button(confirm, 'Cancel').click();
  expect((await readData(page)).assistant).toEqual(saved.assistant);
  await reset.click();
  await button(confirm, 'Reset data').click();
  await expect(button(panel, 'AI Assist')).toHaveAttribute('aria-pressed', 'true');
  expect(await readData(page)).toMatchObject({
    currency: 'PHP',
    assistant: seedCrm(today, 'PHP').assistant,
  });
});

for (const width of [390, 800, 1440]) {
  test(`AC-19: composer keyboard and accessible panel at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await load(page, '/pipeline');
    const panel = await openAssistant(page);
    const message = panel.getByRole('textbox', { name: 'Message', exact: true });
    await message.fill('Show pipeline');
    await message.press('End');
    await message.press('Shift+Enter');
    await message.press('a');
    await expect(message).toHaveValue('Show pipeline\na');
    await message.press('Enter');
    await expect(message).toHaveValue('');
    await expect(panel.getByRole('log')).toContainText('Probability-weighted forecast');
    await expect(message.and(page.locator(':focus-visible'))).toBeInViewport();
    expect(await panel.evaluate((node) => node.scrollWidth)).toBeLessThanOrEqual(
      await panel.evaluate((node) => node.clientWidth),
    );
    await auditAccessibility(page);
    await button(panel, 'Hand off to human').press('Enter');
    const review = dialog(page, 'Request human assistance');
    await expect(review.getByLabel('Subject')).toBeFocused();
    await auditAccessibility(page);
    await page.keyboard.press('Escape');
    await expect(button(panel, 'Hand off to human')).toBeFocused();
    await button(panel, 'Close assistant').press('Enter');
    await expect(button(page, 'AI Assistant')).toBeFocused();
  });
}
