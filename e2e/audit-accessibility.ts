import { expect, type Page } from '@playwright/test';

export async function auditAccessibility(page: Page) {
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
