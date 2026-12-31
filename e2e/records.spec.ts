import { test, expect } from '@playwright/test';

test('Contacts: search, sort, inspect links and prevent linked deletion', async ({ page }) => {
  await page.goto('/contacts');
  const search = page.getByRole('searchbox');
  await search.fill('HARBOR');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByText('Evelyn Wu').click();
  await expect(page.getByRole('dialog')).toContainText('Harbor Studio renewal');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Evelyn Wu', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Delete contact Evelyn Wu' }).click();
  await expect(page.getByText(/Cannot delete a contact/)).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await search.fill('unmatched!');
  await expect(page.getByText('No contacts match your search.')).toBeVisible();
  await search.clear();
  const sort = page.getByRole('columnheader', { name: 'Contact', exact: true });
  await sort.click();
  await expect(page.locator('tbody tr').first()).toContainText('Avery Young');
  await sort.click();
  await expect(page.locator('tbody tr').first()).toContainText('Theo Reed');
});

test('Contact validation, keyboard save, edit, reload and confirmed removal', async ({ page }) => {
  await page.goto('/contacts');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('New contact').click();
  await expect(page.getByRole('textbox', { name: 'Company', exact: true })).toBeFocused();
  await page.getByLabel('Company').fill('Demo company');
  await page.getByLabel('Contact name').fill('   ');
  await page.getByLabel('Email', { exact: true }).fill('EVELYN@HARBORSTUDIO.EXAMPLE');
  await button('Save').click();
  await expect(page.getByText('Contact name is required.')).toBeVisible();
  await expect(page.getByText('This email is already in use.')).toBeVisible();
  await page.getByLabel('Contact name').fill(' Sample Person ');
  await page.getByLabel('Email', { exact: true }).clear();
  await page.getByLabel('Phone', { exact: true }).fill('+44 (20) 1234-5678');
  await page.getByLabel('Phone', { exact: true }).press('Enter');
  await button('Sample Person').click();
  await expect(page.getByText('No linked records.')).toBeVisible();
  await button('Edit contact').click();
  await expect(page.getByRole('textbox', { name: 'Company', exact: true })).toBeFocused();
  await page.getByLabel('Contact name').fill('New Person');
  await button('Save').click();
  await expect(page.getByRole('dialog', { name: /New Person/ })).toBeVisible();
  await page.reload();
  await button('Delete contact New Person').click();
  await button('Cancel').click();
  await button('Delete contact New Person').click();
  await button('Delete').click();
  await expect(button('New Person')).toHaveCount(0);
  await expect(page.getByRole('searchbox')).toBeFocused();
  await expect(page.getByText('Contacts (13)')).toBeVisible();
});

test('Sales teams: search, add, reject duplicate, edit and persist', async ({ page }) => {
  await page.goto('/sales-teams');
  const search = page.getByRole('searchbox');
  await search.fill('COMMERCIAL');
  await expect(page.locator('main section')).toHaveCount(2);
  await expect(page.getByText('PHP 40,600.00')).toBeVisible();
  await search.fill('unmatched!');
  await expect(page.getByText('No team members match your search.')).toBeVisible();
  await search.clear();
  await page.getByText('Add salesperson').click();
  await page.getByLabel('Full name').fill('Test Rep');
  await page.getByLabel('Email', { exact: true }).fill('JAMIE.LEE@relay.example');
  await page.getByLabel('Team', { exact: true }).fill('East');
  await page.getByText('Save', { exact: true }).click();
  await expect(page.getByText('This email is already in use.')).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill('rep@example.test');
  await page.getByText('Save', { exact: true }).click();
  await expect(page.getByText('PHP 0.00')).toBeVisible();
  await page.getByRole('button', { name: 'Edit Test Rep' }).click();
  await page.getByLabel('Role', { exact: true }).selectOption('Sales Manager');
  await page.getByText('Save', { exact: true }).click();
  await expect(page.getByText('Sales Manager · East')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Sales Manager · East')).toBeVisible();
});

for (const [path, action, field] of [
  ['contacts', 'New contact', 'Company'],
  ['sales-teams', 'Add salesperson', 'Full name'],
]) {
  test(path + ' phone: retain drafts on cancelled discard and restore focus', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/' + path);
    const open = page.getByRole('button', { name: action });
    await open.click();
    const input = page.getByLabel(field);
    await input.fill('Draft');
    await page.keyboard.press('Escape');
    await page.getByRole('alertdialog').getByText('Cancel').click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(input).toHaveValue('Draft');
    await page.getByRole('dialog').getByText('Cancel').click();
    await page.getByRole('button', { name: 'Discard', exact: true }).click();
    await expect(open).toBeFocused();
    await expect(page.locator('main')).not.toContainText('Draft');
  });
}

test('history cancellation keeps a nested contact draft and preserves Back and Forward', async ({
  page,
}) => {
  await page.goto('/pipeline');
  const workspace = page.getByRole('navigation', { name: 'Workspace' });
  await workspace.getByRole('link', { name: 'Contacts', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Contacts', exact: true })).toBeVisible();
  await workspace.getByRole('link', { name: 'Sales teams', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sales teams', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/contacts$/);

  await page.getByRole('button', { name: 'Evelyn Wu', exact: true }).click();
  await page.getByRole('button', { name: 'Edit contact', exact: true }).click();
  const name = page.getByLabel('Contact name');
  await name.fill('History draft');
  const confirmation = page.getByRole('alertdialog');
  for (const go of [() => page.goBack(), () => page.goForward()]) {
    await go();
    await confirmation.getByRole('button', { name: 'Cancel' }).click();
    await expect(page).toHaveURL(/\/contacts$/);
    await expect(name).toHaveValue('History draft');
    await expect(
      page.getByRole('dialog', { name: /Evelyn Wu/, includeHidden: true }),
    ).toBeAttached();
  }

  await page.goForward();
  await confirmation.getByRole('button', { name: 'Discard' }).click();
  await expect(page).toHaveURL(/\/sales-teams$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'Add salesperson' }).click();
  const rep = page.getByLabel('Full name');
  await rep.fill('Forward draft');
  await page.goBack();
  await confirmation.getByRole('button', { name: 'Cancel' }).click();
  await expect(page).toHaveURL(/\/sales-teams$/);
  await expect(rep).toHaveValue('Forward draft');
  await page.goBack();
  await confirmation.getByRole('button', { name: 'Discard' }).click();
  await expect(page).toHaveURL(/\/contacts$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

for (const [path, action, field] of [
  ['contacts', 'New contact', 'Company'],
  ['sales-teams', 'Add salesperson', 'Full name'],
]) {
  test(
    path + ': cancelling reload keeps the draft; accepting reload discards it',
    async ({ page }) => {
      await page.goto('/' + path);
      const open = page.getByRole('button', { name: action });
      await open.click();
      const input = page.getByLabel(field);
      await input.fill('Reload draft');

      const prompt = page.waitForEvent('dialog');
      // Schedule a normal page reload without waiting for a navigation we intend to cancel.
      await page.evaluate(() => {
        setTimeout(() => location.reload());
      });
      const cancelled = await prompt;
      expect(cancelled.type()).toBe('beforeunload');
      await cancelled.dismiss();
      await expect(input).toHaveValue('Reload draft');

      const accepted = page.waitForEvent('dialog').then(async (dialog) => {
        expect(dialog.type()).toBe('beforeunload');
        await dialog.accept();
      });
      const loaded = page.waitForEvent('load');
      await page.evaluate(() => {
        setTimeout(() => location.reload());
      });
      await Promise.all([accepted, loaded]);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await open.click();
      await expect(input).toHaveValue('');
      await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
      await page.reload();
      await expect(open).toBeVisible();
    },
  );
}

test('filtered Contacts restore the trigger when retained and search when removed', async ({
  page,
}) => {
  await page.goto('/contacts');
  const search = page.getByRole('searchbox');
  await search.fill('Evelyn Wu');
  const edit = page.getByRole('button', { name: 'Edit contact Evelyn Wu', exact: true });
  await edit.click();
  await page.getByLabel('Company').fill('New Company');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(edit).toBeFocused();

  await page.getByRole('button', { name: 'Evelyn Wu', exact: true }).click();
  await page.getByRole('button', { name: 'Edit contact', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Company', exact: true })).toBeFocused();
  await page.getByLabel('Contact name').fill('Renamed Contact');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const detail = page.getByRole('dialog', { name: /Renamed Contact/ });
  await expect(page.getByLabel('Contact name')).toHaveCount(0);
  await expect(detail.getByRole('button', { name: 'Edit contact', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(search).toBeFocused();
  await expect(page.getByText('No contacts match your search.')).toBeVisible();

  await search.fill('Renamed Contact');
  await page.getByRole('button', { name: 'Edit contact Renamed Contact', exact: true }).click();
  await page.getByLabel('Contact name').fill('Another Contact');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(search).toBeFocused();
});

test('editing a filtered salesperson restores focus to the search if the card disappears', async ({
  page,
}) => {
  await page.goto('/sales-teams');
  const search = page.getByRole('searchbox');
  await search.fill('Jamie Lee');
  await page.getByRole('button', { name: 'Edit Jamie Lee', exact: true }).click();
  await page.getByLabel('Full name').fill('Renamed Rep');
  await page.getByLabel('Email', { exact: true }).fill('renamed@relay.example');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(search).toBeFocused();
  await expect(page.getByText('No team members match your search.')).toBeVisible();
});

test('phone keyboard focus clears the sticky header and deletion error, with visible Material outlines', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 470 });
  await page.goto('/contacts');
  const open = page.getByRole('button', { name: 'New contact' });
  const search = page.getByRole('searchbox');
  await search.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(open).toBeFocused();
  await expect(open).toHaveCSS('outline-style', 'solid');
  await expect(open).toHaveCSS('outline-width', '2px');

  // Put the next backward tab stop directly under the sticky header.
  await page.evaluate(() => window.scrollTo(0, 130));
  await page.keyboard.press('Tab');
  await expect(search).toBeFocused();
  const header = page.locator('.topbar');
  await expect
    .poll(async () => {
      const bounds = (await header.boundingBox())!;
      return (await search.boundingBox())!.y - (bounds.y + bounds.height);
    })
    .toBeGreaterThanOrEqual(4);

  // Arrange the linked delete button at the bottom before the persistent error opens.
  const remove = page.getByRole('button', { name: 'Delete contact Evelyn Wu' });
  await remove.evaluate((button) => {
    button.focus();
    const bottom = button.getBoundingClientRect().bottom;
    window.scrollBy(0, bottom - window.innerHeight + 12);
  });
  await page.keyboard.press('Enter');
  const snackbar = page.locator('.crm-workspace-error');
  await expect(snackbar).toContainText('Cannot delete a contact');
  await expect(remove).toBeFocused();
  await expect
    .poll(async () => {
      const bounds = (await remove.boundingBox())!;
      return (await snackbar.boundingBox())!.y - (bounds.y + bounds.height);
    })
    .toBeGreaterThanOrEqual(4);
  await page.keyboard.press('Tab');
  const next = page.locator('tbody button:focus');
  await expect(next).toHaveCount(1);
  await expect
    .poll(async () => {
      const bounds = (await next.boundingBox())!;
      return (await snackbar.boundingBox())!.y - (bounds.y + bounds.height);
    })
    .toBeGreaterThanOrEqual(4);
  const dismiss = snackbar.getByRole('button', { name: 'Dismiss' });
  // Tab through the remaining row actions to the snackbar without focusing it directly.
  const tabLimit = (await page.locator('tbody button').count()) + 5;
  const focusedDismiss = dismiss.and(page.locator(':focus'));
  for (let tab = 0; tab < tabLimit && !(await focusedDismiss.count()); tab++) {
    await page.keyboard.press('Tab');
  }
  await expect(dismiss).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(snackbar).toHaveCount(0);
  await expect(search).toBeFocused();
  await expect(search).toBeInViewport({ ratio: 1 });
  await expect
    .poll(async () => {
      const bounds = (await header.boundingBox())!;
      return (await search.boundingBox())!.y - (bounds.y + bounds.height);
    })
    .toBeGreaterThanOrEqual(4);

  await remove.focus();
  await page.keyboard.press('Enter');
  await expect(dismiss).toBeVisible();
  await open.focus();
  // Activate Dismiss without changing focus, unlike a normal pointer click.
  await dismiss.dispatchEvent('click');
  await expect(snackbar).toHaveCount(0);
  await expect(open).toBeFocused();
});

test('record lists and dialogs fit desktop, tablet and phone workspaces', async ({
  page,
}, info) => {
  for (const width of [1440, 800, 390]) {
    await page.setViewportSize({ width, height: 850 });
    for (const path of ['contacts', 'sales-teams']) {
      await page.goto('/' + path);
      const create = page.getByRole('button', {
        name: path === 'contacts' ? 'New contact' : 'Add salesperson',
      });
      await expect(create).toBeVisible();
      if (path === 'contacts') {
        expect(await page.locator('thead').evaluate((el) => el.clientHeight)).toBeLessThan(60);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      await page.screenshot({ path: info.outputPath(path + width + '.png') });
      await create.click();
      await expect(page.getByRole('dialog').locator('input').first()).toBeFocused();
      await page.screenshot({ path: info.outputPath(path + width + 'form.png') });
      await page.mouse.click(2, 2);
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
  }
});
