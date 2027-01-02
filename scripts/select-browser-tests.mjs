import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const BASELINE_SPECS = ['workspace', 'workspace-filters'];

// Only these page templates/styles have a bounded browser impact. Feature logic,
// shared views and styles, routing, persistence, and persona behavior are not allowlisted.
const PAGE_SPECS = new Map([
  ['activities/activities-page', ['activities', 'demo-account']],
  ['contacts/contacts-page', ['records', 'sales-pipeline', 'workspace-focus', 'demo-account']],
  ['inbox/inbox-page', ['inbox', 'assistant', 'demo-account']],
  ['leads/leads-page', ['sales-pipeline', 'demo-account']],
  ['overview/overview-page/overview-page', ['reporting', 'demo-account']],
  ['reports/reports-page/reports-page', ['reporting', 'demo-account']],
  ['sales-teams/sales-teams-page', ['records', 'sales-pipeline', 'workspace-focus', 'demo-account']],
]);

const SPEC_ONLY = new Set([
  'activities',
  'assistant',
  'inbox',
  'records',
  'reporting',
  'sales-pipeline',
  'workspace-focus',
]);

function full(reason) {
  return { specs: [], reason };
}

export function selectBrowserTests({ event, baseSha, sha }, git = gitOutput) {
  if (event !== 'pull_request') return full('Pushes and manual runs use the full suite.');
  if (!/^[0-9a-f]{40}$/.test(baseSha ?? '') || !/^[0-9a-f]{40}$/.test(sha ?? '')) {
    return full('Pull request comparison metadata is missing or invalid.');
  }

  let fields;
  try {
    if (
      git(['rev-parse', 'HEAD']).trim() !== sha ||
      git(['rev-parse', 'HEAD^1']).trim() !== baseSha
    ) {
      return full('The checkout does not match the pull request merge and base.');
    }
    fields = git([
      'diff',
      '--no-ext-diff',
      '--no-textconv',
      '--no-renames',
      '--name-status',
      '-z',
      baseSha,
      sha,
      '--',
    ]).split('\0');
  } catch {
    return full('Git could not determine the complete pull request diff.');
  }

  if (fields.pop() !== '' || fields.length === 0 || fields.length % 2 !== 0) {
    return full('The pull request change list is empty or invalid.');
  }

  const specs = new Set(BASELINE_SPECS);
  for (let index = 0; index < fields.length; index += 2) {
    const status = fields[index];
    const path = fields[index + 1];
    if (status !== 'M') return full('A file was added, deleted, renamed, or changed type.');
    if (/^(?:README\.md|CHANGELOG\.md|docs\/[a-z0-9-]+\.md)$/.test(path)) {
      continue;
    }

    const page = /^src\/app\/features\/(.+)\.(?:html|scss)$/.exec(path)?.[1];
    const pageSpecs = PAGE_SPECS.get(page);
    if (pageSpecs) {
      for (const spec of pageSpecs) specs.add(spec);
      continue;
    }

    const spec = /^e2e\/([a-z-]+)\.spec\.ts$/.exec(path)?.[1];
    if (SPEC_ONLY.has(spec)) {
      specs.add(spec);
      continue;
    }

    return full('A change is shared, high risk, or outside the browser test map.');
  }

  return {
    specs: [...specs].map((spec) => `e2e/${spec}.spec.ts`).sort(),
    reason: 'All changes are mapped; run the workspace baseline and affected specs.',
  };
}

function gitOutput(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

if (import.meta.main) {
  const { GITHUB_EVENT_NAME, PR_BASE_SHA, GITHUB_SHA, GITHUB_OUTPUT } = process.env;
  const { specs, reason } = selectBrowserTests({
    event: GITHUB_EVENT_NAME,
    baseSha: PR_BASE_SHA,
    sha: GITHUB_SHA,
  });
  console.log(`Browser scope: ${specs.length ? 'targeted' : 'full'}. ${reason}`);
  if (specs.length) console.log(specs.join('\n'));
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `specs=${specs.join(' ')}\n`);
}
