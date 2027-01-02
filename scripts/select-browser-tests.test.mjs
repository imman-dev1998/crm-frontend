import assert from 'node:assert/strict';
import { test } from 'node:test';
import { selectBrowserTests } from './select-browser-tests.mjs';

const baseSha = 'a'.repeat(40);
const sha = 'b'.repeat(40);
const pullRequest = { event: 'pull_request', baseSha, sha };

function checkout(diff, { head = sha, parent = baseSha } = {}) {
  return (args) => {
    if (args[0] === 'rev-parse') return `${args[1] === 'HEAD' ? head : parent}\n`;
    assert.deepEqual(args.slice(-4), ['-z', baseSha, sha, '--']);
    return diff;
  };
}

test('combines affected browser workflows with the axe-enabled baseline', () => {
  const diff = [
    'M',
    'src/app/features/activities/activities-page.html',
    'M',
    'src/app/features/activities/activities-page.scss',
    'M',
    'e2e/inbox.spec.ts',
    'M',
    'docs/deployment.md',
    '',
  ].join('\0');
  assert.deepEqual(selectBrowserTests(pullRequest, checkout(diff)).specs, [
    'e2e/activities.spec.ts',
    'e2e/demo-account.spec.ts',
    'e2e/inbox.spec.ts',
    'e2e/workspace-filters.spec.ts',
    'e2e/workspace.spec.ts',
  ]);
});

for (const feature of ['contacts', 'sales-teams']) {
  for (const extension of ['html', 'scss']) {
    const path = `src/app/features/${feature}/${feature}-page.${extension}`;
    test(`${feature} ${extension} changes run cross-feature sales checks and the baseline`, () => {
      const diff = ['M', path, ''].join('\0');
      assert.deepEqual(selectBrowserTests(pullRequest, checkout(diff)).specs, [
        'e2e/demo-account.spec.ts',
        'e2e/records.spec.ts',
        'e2e/sales-pipeline.spec.ts',
        'e2e/workspace-filters.spec.ts',
        'e2e/workspace-focus.spec.ts',
        'e2e/workspace.spec.ts',
      ]);
    });
  }
}

test('documentation-only pull requests still run the browser baseline', () => {
  const diff = ['M', 'README.md', ''].join('\0');
  assert.deepEqual(selectBrowserTests(pullRequest, checkout(diff)).specs, [
    'e2e/workspace-filters.spec.ts',
    'e2e/workspace.spec.ts',
  ]);
});

test('push and manual runs do not narrow the browser suite or consult Git', () => {
  for (const event of ['push', 'workflow_dispatch']) {
    const unexpectedGit = () => assert.fail('Should not read the diff');
    assert.match(selectBrowserTests({ ...pullRequest, event }, unexpectedGit).reason, /full suite/);
    assert.deepEqual(selectBrowserTests({ ...pullRequest, event }).specs, []);
  }
});

test('one high-risk or unclassified path forces full regression even with mapped changes', () => {
  for (const path of [
    'src/app/app.scss',
    'src/app/app.routes.ts',
    'src/app/shared/record-list.scss',
    'src/app/state/crm-store.ts',
    'src/app/data-access/crm-storage.ts',
    'src/app/features/settings/settings-page.html',
    'public/_headers',
    'package-lock.json',
    'e2e/audit-accessibility.ts',
    'playwright.config.ts',
    '.github/workflows/ci.yml',
    'scripts/select-browser-tests.mjs',
    'new-area/view.html',
  ]) {
    const diff = ['M', 'e2e/inbox.spec.ts', 'M', path, ''].join('\0');
    assert.deepEqual(selectBrowserTests(pullRequest, checkout(diff)).specs, [], path);
  }
});

test('missing, invalid, or unexpected comparison data falls back to full regression', () => {
  const diff = ['M', 'e2e/inbox.spec.ts', ''].join('\0');
  assert.deepEqual(selectBrowserTests({ ...pullRequest, baseSha: '' }).specs, []);
  assert.deepEqual(selectBrowserTests(pullRequest, checkout(diff, { parent: sha })).specs, []);
  assert.deepEqual(selectBrowserTests(pullRequest, checkout(diff, { head: baseSha })).specs, []);
  assert.deepEqual(
    selectBrowserTests(pullRequest, () => {
      throw new Error('No git data');
    }).specs,
    [],
  );
  for (const invalid of ['', 'M\0', 'M\0e2e/inbox.spec.ts', 'M\0e2e/inbox.spec.ts\nREADME.md\0']) {
    assert.deepEqual(selectBrowserTests(pullRequest, checkout(invalid)).specs, []);
  }
});

test('added, deleted, renamed and type-changed files are never treated as safe modifications', () => {
  for (const status of ['A', 'D', 'R100', 'T']) {
    const diff = [status, 'e2e/inbox.spec.ts', ''].join('\0');
    assert.deepEqual(selectBrowserTests(pullRequest, checkout(diff)).specs, [], status);
  }
});
