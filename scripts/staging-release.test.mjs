import assert from 'node:assert/strict';
import { mkdtempDisposable, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { stagingVersion } from './staging-release.mjs';

const worker = 'crm-frontend-staging';
const origin = 'https://crm-frontend-staging.imman-dev1998.workers.dev';
const version = '11111111-1111-4111-8111-111111111111';
const previous = '22222222-2222-4222-8222-222222222222';
const deployment = {
  id: '33333333-3333-4333-8333-333333333333',
  versions: [{ version_id: version, percentage: 100 }],
};
const deploy = {
  type: 'deploy',
  version: 1,
  worker_name: worker,
  targets: [origin],
  version_id: version,
};
const fixture = { CLOUDFLARE_ACCOUNT_ID: '0'.repeat(32), CLOUDFLARE_API_TOKEN: 'fixture-only' };
const api =
  'https://api.cloudflare.com/client/v4/accounts/' + fixture.CLOUDFLARE_ACCOUNT_ID + '/workers';
const ok = (result) => Response.json({ success: true, result });
const session = { type: 'wrangler-session', version: 1 };
const jsonl = (...entries) => entries.map((entry) => JSON.stringify(entry)).join('\n') + '\n';

function cloudflare(readDeployments, owner = 'imman-dev1998') {
  return async (url, options) => {
    assert.equal(options.redirect, 'error');
    if (url === api + '/subdomain') return ok({ subdomain: owner });
    assert.equal(url, api + '/scripts/' + worker + '/deployments');
    return readDeployments();
  };
}

async function verify(t, request, output = jsonl(session, deploy)) {
  const directory = await mkdtempDisposable(join(tmpdir(), 'staging-result-'));
  t.after(() => directory.remove());
  const path = join(directory.path, 'result.jsonl');
  if (output !== null) await writeFile(path, output);
  return stagingVersion('after', { ...fixture, WRANGLER_OUTPUT_FILE_PATH: path }, request);
}

test('before records the rollback candidate without requiring Wrangler output', async () => {
  const request = cloudflare(() => ok({ deployments: [deployment] }));
  assert.equal(
    await stagingVersion('before', fixture, request),
    `before • ${origin} • deployment ${deployment.id} • active version ${version}`,
  );
});

test('after matches the Wrangler version, not the Cloudflare deployment ID', async (t) => {
  const request = cloudflare(() => ok({ deployments: [deployment] }));
  assert.equal(
    await verify(t, request),
    `after • ${origin} • deployment ${deployment.id} • active version ${version}`,
  );
});

test('an absent result path or invalid phase cannot bypass verification', async () => {
  const request = async () => assert.fail('unexpected request');
  await assert.rejects(stagingVersion('after', fixture, request), /Missing Wrangler output path/);
  await assert.rejects(
    stagingVersion('unknown', fixture, request),
    /Expected version before or after/,
  );
});

for (const [name, output, error] of [
  ['missing file', null, /Cannot read Wrangler/],
  ['empty output', '', /Invalid Wrangler/],
  ['malformed JSON', jsonl(deploy) + 'not-json', /Invalid Wrangler/],
  ['no deploy record', jsonl(session), /exactly one Wrangler/],
  ['ambiguous results', jsonl(deploy, deploy), /exactly one Wrangler/],
  ['failed command', jsonl(deploy, { type: 'command-failed' }), /reported failure/],
  ['unknown schema', jsonl({ ...deploy, version: 2 }), /schema/],
  ['missing Worker', jsonl({ ...deploy, worker_name: undefined }), /expected staging Worker/],
  ['another Worker', jsonl({ ...deploy, worker_name: 'other' }), /expected staging Worker/],
  [
    'wrong URL',
    jsonl({ ...deploy, targets: ['https://other.invalid'] }),
    /expected staging Worker/,
  ],
  ['missing version', jsonl({ ...deploy, version_id: undefined }), /Wrangler version ID/],
  ['invalid version', jsonl({ ...deploy, version_id: 'invalid' }), /Wrangler version ID/],
]) {
  test('rejects Wrangler output before contacting Cloudflare: ' + name, async (t) => {
    const request = t.mock.fn(async () => assert.fail('unexpected request'));
    await assert.rejects(verify(t, request, output), error);
    assert.equal(request.mock.callCount(), 0);
  });
}

test('rejects the wrong account before reading deployments', async (t) => {
  const read = t.mock.fn();
  await assert.rejects(verify(t, cloudflare(read, 'other')), /does not own/);
  assert.equal(read.mock.callCount(), 0);
});

for (const [name, read, error] of [
  [
    'network failure',
    () => {
      throw new Error('untrusted details');
    },
    /request failed/,
  ],
  ['HTTP failure', () => new Response(null, { status: 403 }), /HTTP 403/],
  ['invalid JSON', () => new Response('not-json'), /Invalid Cloudflare/],
  [
    'API failure',
    () => Response.json({ success: false, result: { deployments: [deployment] } }),
    /unsuccessful/,
  ],
  ['no deployments', () => ok({ deployments: [] }), /one active/],
  [
    'missing deployment ID',
    () => ok({ deployments: [{ versions: deployment.versions }] }),
    /one active/,
  ],
]) {
  test('fails closed on ' + name, async (t) => {
    await assert.rejects(verify(t, cloudflare(read)), error);
  });
}

for (const [name, versions, error] of [
  ['missing active version ID', [{ percentage: 100 }], /one active/],
  ['partial traffic', [{ version_id: version, percentage: 90 }], /one active/],
  [
    'split traffic',
    [
      { version_id: version, percentage: 80 },
      { version_id: previous, percentage: 20 },
    ],
    /one active/,
  ],
  [
    'different latest version despite a matching older deployment',
    [{ version_id: previous, percentage: 100 }],
    /does not match/,
  ],
]) {
  test('rejects ' + name, async (t) => {
    const request = cloudflare(() =>
      ok({ deployments: [{ ...deployment, versions }, deployment] }),
    );
    await assert.rejects(verify(t, request), error);
  });
}
