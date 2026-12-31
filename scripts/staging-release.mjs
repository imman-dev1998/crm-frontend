import assert from 'node:assert/strict';
import { appendFile, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const repository = 'imman-dev1998/crm-frontend';
const owner = 'imman-dev1998';
const worker = 'crm-frontend-staging';
const origin = 'https://crm-frontend-staging.imman-dev1998.workers.dev';
const assets = 'dist/crm-frontend/browser';
const env = process.env;

async function summary(line) {
  console.log(line);
  if (env.GITHUB_STEP_SUMMARY) await appendFile(env.GITHUB_STEP_SUMMARY, line + '\n\n');
}

async function github(path, redirect = 'error') {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (env.GH_TOKEN) headers.Authorization = 'Bearer ' + env.GH_TOKEN;
  const response = await fetch('https://api.github.com/repos/' + repository + path, {
    headers,
    redirect,
    signal: AbortSignal.timeout(30_000),
  });
  if (redirect === 'manual') return response;
  assert(response.ok, 'GitHub ' + path + ': HTTP ' + response.status);
  return response.json();
}

async function verifyGate() {
  const path = '/environments/staging';
  const environment = await github(path);
  assert(environment.name === 'staging', 'Expected the existing staging environment');
  assert(
    environment.can_admins_bypass === false,
    'Staging must explicitly disallow administrator bypass',
  );
  const rule = environment.protection_rules.find((entry) => entry.type === 'required_reviewers');
  assert(rule?.prevent_self_review === false, 'Staging must allow owner self-review');
  assert(
    rule.reviewers.length === 1 &&
      rule.reviewers[0].type === 'User' &&
      rule.reviewers[0].reviewer.login === owner,
    'The project owner must be the required reviewer',
  );
  assert(
    environment.deployment_branch_policy?.custom_branch_policies === true &&
      environment.deployment_branch_policy.protected_branches === false,
    'Staging must use a selected branch policy',
  );
  const policies = await github(path + '/deployment-branch-policies');
  assert(
    policies.total_count === 1 &&
      policies.branch_policies[0]?.type === 'branch' &&
      policies.branch_policies[0]?.name === 'main',
    'Only the main branch may deploy to staging',
  );
  await summary(
    'Verified staging approval: owner required, self-review allowed, no admin bypass, main only.',
  );
}

async function downloadArtifact() {
  const {
    CI_RUN_ID: runId,
    RELEASE_SHA: sha,
    EXPECTED_ARTIFACT_ID: expectedId,
    EXPECTED_ARTIFACT_DIGEST: expectedDigest,
  } = env;
  assert(/^[1-9]\d*$/.test(runId ?? ''), 'CI run ID must be a positive integer');
  assert(/^[0-9a-f]{40}$/.test(sha ?? ''), 'Supply the full lowercase commit SHA');
  const runPath = '/actions/runs/' + runId;
  const [workflow, run] = await Promise.all([github('/actions/workflows/ci.yml'), github(runPath)]);
  assert(
    run.workflow_id === workflow.id && workflow.path === '.github/workflows/ci.yml',
    'Select a run of the repository CRM CI workflow',
  );
  assert(
    run.repository.full_name === repository &&
      run.head_repository.full_name === repository &&
      run.head_branch === 'main' &&
      ['push', 'workflow_dispatch'].includes(run.event),
    'Select a first-party main CI run, not a pull request or fork run',
  );
  assert(
    run.status === 'completed' && run.conclusion === 'success' && run.head_sha === sha,
    'Selected CI run must have completed successfully for the exact SHA',
  );

  const { artifacts, total_count: count } = await github(
    runPath + '/artifacts?name=crm-demo-' + sha + '&per_page=2',
  );
  assert(
    count === 1 && artifacts.length === 1,
    'Expected exactly one SHA-named artifact for this run',
  );
  const [{ id, name, digest, expired, expires_at: expiry, workflow_run: source }] = artifacts;
  assert(
    name === 'crm-demo-' + sha && expired === false && Date.parse(expiry) > Date.now(),
    'The matching CI artifact is missing or expired',
  );
  assert(
    source.id === run.id &&
      source.repository_id === run.repository.id &&
      source.head_repository_id === run.repository.id &&
      source.head_branch === 'main' &&
      source.head_sha === sha,
    'Artifact metadata does not match the selected CI run and SHA',
  );
  assert(/^sha256:[0-9a-f]{64}$/.test(digest ?? ''), 'Artifact is missing a SHA-256 digest');
  if (expectedId || expectedDigest) {
    assert(
      String(id) === expectedId && digest === expectedDigest,
      'Artifact ID or digest changed while waiting for approval',
    );
  }

  const redirect = await github('/actions/artifacts/' + id + '/zip', 'manual');
  assert(
    redirect.status === 302,
    'GitHub did not issue an artifact download URL: HTTP ' + redirect.status,
  );
  const url = new URL(redirect.headers.get('location'));
  assert(url.protocol === 'https:', 'Artifact download must use HTTPS');
  // Do not send the repository token to the signed download URL or print that URL.
  const archive = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(60_000),
  }).catch(() => {
    throw new Error('Could not download the CI artifact ZIP');
  });
  assert(archive.ok, 'Artifact download failed: HTTP ' + archive.status);
  await writeFile(join(env.RUNNER_TEMP, 'crm-ci.zip'), Buffer.from(await archive.arrayBuffer()), {
    flag: 'wx',
  });
  if (env.GITHUB_OUTPUT) {
    await appendFile(env.GITHUB_OUTPUT, 'artifact_id=' + id + '\nartifact_digest=' + digest + '\n');
  }
  await summary('CI ' + runId + ' • commit ' + sha + ' • artifact ' + id + ' • ' + digest);
}

const versionId = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

async function deployedVersion(path) {
  assert(path, 'Missing Wrangler output path');
  const output = await readFile(path, 'utf8').catch(() => {
    throw new Error('Cannot read Wrangler deployment output');
  });
  let records;
  try {
    records = output
      .trim()
      .split(/\r?\n/)
      .map((line) => JSON.parse(line));
  } catch {
    // JSON parse errors may quote raw CLI output.
    throw new Error('Invalid Wrangler deployment output');
  }
  assert(!records.some((entry) => entry?.type === 'command-failed'), 'Wrangler reported failure');
  const deployments = records.filter((entry) => entry?.type === 'deploy');
  assert(deployments.length === 1, 'Expected exactly one Wrangler deploy result');
  const [result] = deployments;
  assert(result.version === 1, 'Unsupported Wrangler deploy result schema');
  assert(
    result.worker_name === worker &&
      Array.isArray(result.targets) &&
      result.targets.length === 1 &&
      result.targets[0] === origin,
    'Wrangler did not report the expected staging Worker and URL',
  );
  assert(
    typeof result.version_id === 'string' && versionId.test(result.version_id),
    'Missing or invalid Wrangler version ID',
  );
  return result.version_id;
}

export async function stagingVersion(phase, environment = env, request = fetch) {
  assert(phase === 'before' || phase === 'after', 'Expected version before or after');
  const expected =
    phase === 'after' ? await deployedVersion(environment.WRANGLER_OUTPUT_FILE_PATH) : null;
  const { CLOUDFLARE_ACCOUNT_ID: accountId, CLOUDFLARE_API_TOKEN: token } = environment;
  assert(/^[0-9a-f]{32}$/.test(accountId ?? '') && token, 'Missing staging Cloudflare credentials');
  const account = 'https://api.cloudflare.com/client/v4/accounts/' + accountId + '/workers';
  async function readCloudflare(path) {
    const response = await request(account + path, {
      headers: { Authorization: 'Bearer ' + token },
      redirect: 'error',
      signal: AbortSignal.timeout(30_000),
    }).catch(() => {
      throw new Error('Cloudflare verification request failed');
    });
    assert(response.ok, 'Cloudflare verification failed: HTTP ' + response.status);
    const body = await response.json().catch(() => {
      throw new Error('Invalid Cloudflare verification response');
    });
    assert(body?.success === true && body.result, 'Cloudflare verification was unsuccessful');
    return body.result;
  }
  const subdomain = await readCloudflare('/subdomain');
  assert(
    subdomain.subdomain === owner,
    'Cloudflare account does not own the expected workers.dev subdomain',
  );
  const { deployments } = await readCloudflare('/scripts/' + worker + '/deployments');
  const latest = Array.isArray(deployments) && deployments[0];
  const active = latest?.versions?.[0];
  assert(
    typeof latest?.id === 'string' &&
      (versionId.test(latest.id) || /^[0-9a-f]{32}$/i.test(latest.id)) &&
      Array.isArray(latest.versions) &&
      latest.versions.length === 1 &&
      active?.percentage === 100 &&
      typeof active.version_id === 'string' &&
      versionId.test(active.version_id),
    'Expected one active staging version at 100% traffic',
  );
  assert(
    phase === 'before' || active.version_id === expected,
    'Active staging version does not match the Wrangler deploy result',
  );
  return `${phase} • ${origin} • deployment ${latest.id} • active version ${active.version_id}`;
}

async function smoke() {
  const headerRules = (await readFile(join(assets, '_headers'), 'utf8')).trim().split(/\r?\n/);
  assert.equal(headerRules.shift(), '/*');
  const headers = headerRules.map((line) => {
    const colon = line.indexOf(':');
    return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
  });
  const request = (path) =>
    fetch(origin + path, {
      redirect: 'manual',
      headers: { 'Cache-Control': 'no-cache' },
      signal: AbortSignal.timeout(20_000),
    });
  const checkHeaders = (response, path) => {
    for (const [name, value] of headers) {
      assert.equal(response.headers.get(name), value, path + ': ' + name);
    }
  };
  const files = (await readdir(assets)).filter((name) => name !== '_headers');
  const verifyFile = async (name, path) => {
    const response = await request(path);
    assert.equal(response.status, 200, path);
    checkHeaders(response, path);
    const type = response.headers.get('content-type') ?? '';
    if (name.endsWith('.js')) assert.match(type, /^(text|application)\/javascript\b/i, path);
    if (name.endsWith('.css')) assert.match(type, /^text\/css\b/i, path);
    if (name.endsWith('.html')) assert.match(type, /^text\/html\b/i, path);
    const expected = await readFile(join(assets, name));
    assert(
      Buffer.from(await response.arrayBuffer()).equals(expected),
      path + ': asset bytes differ from CI',
    );
  };
  for (const name of files) {
    await verifyFile(name, name === 'index.html' ? '/' : '/' + name);
  }
  const routes = [
    'pipeline',
    'overview',
    'leads',
    'contacts',
    'activities',
    'sales-teams',
    'reports',
    'inbox',
    'settings',
    'demo-sign-in',
  ];
  for (const route of routes) await verifyFile('index.html', '/' + route);

  const html = await readFile(join(assets, 'index.html'));
  for (const path of ['/_headers', '/missing-test-asset.js', '/package.json', '/main.js.map']) {
    const response = await request(path);
    if (response.status === 404) continue;
    assert(
      response.status === 200 &&
        /^text\/html\b/i.test(response.headers.get('content-type') ?? '') &&
        Buffer.from(await response.arrayBuffer()).equals(html),
      path + ': unexpected public content',
    );
    await summary(
      'Hosting observation: ' + path + ' returns the SPA shell (HTTP 200), not a public file.',
    );
  }
  const http = await fetch(origin.replace('https:', 'http:') + '/', {
    redirect: 'manual',
    signal: AbortSignal.timeout(20_000),
  });
  const redirectsToHttps =
    [301, 302, 307, 308].includes(http.status) && http.headers.get('location') === origin + '/';
  await summary(
    'Hosting observation: HTTP / returned ' +
      http.status +
      (redirectsToHttps
        ? ' and redirected to staging HTTPS.'
        : ' without the expected HTTPS redirect.'),
  );
  await summary(
    'HTTPS smoke passed: ' +
      files.length +
      ' public assets match CI byte-for-byte; ' +
      'nine CRM routes and demo sign-in serve the correct shell and configured headers. ' +
      'Browser, keyboard, and axe checks are separate release verification.',
  );
}

if (import.meta.main) {
  switch (process.argv[2]) {
    case 'gate':
      await verifyGate();
      break;
    case 'download':
      await downloadArtifact();
      break;
    case 'version':
      await summary(await stagingVersion(process.argv[3]));
      break;
    case 'smoke':
      await smoke();
      break;
    default:
      throw new Error('Expected gate, download, version, or smoke');
  }
}
