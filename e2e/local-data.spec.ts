import { expect, test } from '@playwright/test';

test('seeds the Angular dataset on first browser load and leaves the prototype alone', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('prototype-fixture-set')) {
      localStorage.setItem('relay-crm-v1', 'prototype fixture');
      sessionStorage.setItem('prototype-fixture-set', 'true');
    }
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Sales pipeline' })).toBeVisible();

  const readData = () =>
    page.evaluate(() => ({
      angular: localStorage.getItem('relay-crm-angular-v1'),
      prototype: localStorage.getItem('relay-crm-v1'),
    }));
  const initial = await readData();
  expect(initial.prototype).toBe('prototype fixture');
  expect(initial.angular).not.toBeNull();
  expect(JSON.parse(initial.angular!)).toMatchObject({ version: 1, currency: 'PHP' });

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sales pipeline' })).toBeVisible();
  expect(await readData()).toEqual(initial);
});
