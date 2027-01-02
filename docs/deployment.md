# CRM demo deployment

Scope: the existing Angular client-rendered, fictional-data demonstration. Actual authentication,
server-controlled persistence, external AI, and backend services are out of scope. Never enter or
publish real customer data, credentials, or secret configuration. Logout and refresh preserve the
browser-local CRM dataset; use the Settings reset control to clear demo data on a shared browser.

## Configuration and approval

- Host: Cloudflare Workers Static Assets (free plan, static assets only; no Worker script).
- Existing staging Worker: `crm-frontend-staging` at
  <https://crm-frontend-staging.imman-dev1998.workers.dev>. Staging CD uses
  [its dedicated Wrangler config](../wrangler.staging.jsonc); the original
  [config](../wrangler.jsonc) is not the staging deployment target.
- Git branch: `main`. Use a separately accepted commit, never a dirty working tree.
- App: `npm run build -- --configuration production`, output `dist/crm-frontend/browser`.
- Node: `.nvmrc` (26.14.0); npm: `package.json` (12.2.3); use the committed lockfile.
- Static assets configuration: `wrangler.jsonc` enables single-page-application routing,
  serving index.html on browser navigation to unmatched paths; existing assets retain normal routing.
- `public/_headers` is copied into the static output. CSP allows same-origin scripts and network
  requests, no inline script or eval, and permits inline styles for Angular/Material runtime styles.
  The production build disables CSS/font inlining so it does not require the stylesheet-loading
  inline script. No backend, API credentials or additional services are deployed.
- Security response headers: CSP, frame protection, MIME sniffing protection, referrer policy,
  permissions policy, and HSTS. Verify actual HTTPS behavior and header delivery after deployment.

Do not change billing, create paid resources, connect additional repositories, deploy or enable
automatic production deployments without the owner's authorization. Select only this repository
if using the Cloudflare GitHub integration.

## CI and release gates

The [CRM CI workflow](../.github/workflows/ci.yml) keeps one `verify` job for all pushes to
`main`, pull requests targeting `main`, and manual runs. Every run installs locked dependencies,
audits advisories, runs lint and the full Vitest suite, builds for production, and checks compiled
assets with the same CSP and header rules in a loopback-only smoke-test server. CI does not deploy.

| Change or event | Chromium coverage |
|---|---|
| PR modifying only mapped page templates/styles, mapped E2E specs, or existing documentation in the allowlist | Workspace and filter suites (including axe), plus the union of affected browser specs. |
| PR with shared or high-risk changes, an unmapped path, an addition/deletion/rename/type change, or an empty or unreliable comparison | Full suite. |
| Push to `main` or manual run | Full suite, including when validating a PR revision on a branch by manual dispatch. |

The [selector](../scripts/select-browser-tests.mjs) compares the PR merge checkout to its verified
base parent and logs the scope and reason. It does not accept a change label or PR-supplied list of
test commands. If review identifies wider impact than the map covers, verify the full suite before
acceptance. Pass/fail evidence from a targeted PR run is not release evidence.

The audit command fails for high or critical advisories; review any remaining advisories for
actual release-blocking risks. The E2E runner enables the pinned axe-core 4.11.1 by setting
`CRM_AXE_PATH` explicitly, not by relying on an optional environment on the developer's PC.
Only a successful push or manual CI run on `main` archives the verified browser output as
`crm-demo-<full commit SHA>` for seven days. The staging workflow still promotes that exact ZIP
by CI run ID, SHA, artifact identity, and digest, without rebuilding or bypassing approval.

Verify independently reviewed changes and documented human acceptance. Check GitHub Actions for a
successful run on the exact commit intended for release. Review security findings and test scope:
SEC-01, retained local data after logout, is a documented fictional-demo limitation; SEC-02,
incomplete CSV protection in additional spreadsheet cases, is non-blocking hardening for the demo.
A full production security assessment is required before real customer data is supported.

Windows local checks (from the repository root; use the pinned toolchain):

```powershell
npm.cmd ci --no-audit --no-fund
npm.cmd audit --audit-level=high
npm.cmd run lint
npm.cmd test -- --watch=false
npm.cmd run build -- --configuration production
npm.cmd exec -- playwright install chromium
$env:CRM_AXE_PATH = (Resolve-Path node_modules/axe-core/axe.min.js).Path
npm.cmd run test:e2e -- --workers=1 --retries=0 --reporter=list
node scripts/verify-demo-build.mjs
```

If working on an already verified exact revision, reuse valid evidence rather than repeating checks.
The local smoke script checks the compiled application, all nine routes and reloads, interaction and
sign-in navigation, strict script CSP, missing assets, and no unexpected network/console errors.
It simulates static delivery locally; it does not establish Cloudflare's actual TLS/header behavior.

## First deployment reference: owner-controlled

The following original setup instructions are for bootstrapping a demo Worker. Do not use
them to release to the existing staging Worker; use the manual promotion procedure below.

1. Review and accept the repository changes; commit/push only with authorization.
2. Confirm the exact revision passes CI. Use the verified build artifact for that SHA, extracted so
   index.html and _headers are directly in `dist/crm-frontend/browser`, or recreate the build from
   that accepted revision with the pinned toolchain. Never upload the repository itself.
3. Sign in to Cloudflare and enable a free workers.dev subdomain. Do not set up paid services.
4. From the project root, use the pinned official CLI to authenticate:

   ```powershell
   npx.cmd --yes wrangler@4.177.0 login
   ```

5. **Only after explicit deployment approval**, the owner performs the first deployment:

   ```powershell
   npx.cmd --yes wrangler@4.177.0 deploy
   ```

   The version-controlled config publishes static assets at the configured directory. Record the
   resulting URL and deployment version. Do not share it as an accepted release until smoke tests
   pass. No token is needed in frontend code.
6. If using the Git-integrated Workers Builds setup instead, select the exact Worker name and
   repository root. Set the build command to install the pinned npm, install locked dependencies
   and run the production build. Set `NODE_VERSION=26.14.0`. Do not use the default auto-deploy
   command: use `npx --yes wrangler@4.177.0 versions upload` for non-promoting version builds
   and disable branch previews as appropriate. Alternatively use the manual CLI path with
   Git integration disconnected from production builds. The first deployment and subsequent
   promotion are explicit owner actions, only after CI and review. A Pages project is a different
   hosting setup; do not mix its configuration with this Workers project.

## Verify the actual deployment

On the final HTTPS URL, inspect response headers for the root, deep-link navigations
(/pipeline, /contacts, /reports, /demo-sign-in), and assets. Verify HTTP-to-HTTPS behavior,
CSP applied without violations or unexplained external requests, no MIME mismatch, and no
unintended source maps or repository files published. Test all nine routes and refresh, demo
sign-in/logout/account disclosure and keyboard focus, mock CRM record edits and persistence
with isolated fictional data, CSV/JSON export, simulated assistant and responsive layouts.
Run scoped accessibility checks and report actual browser and hosting evidence.
Check that missing non-navigation assets do not incorrectly serve the SPA HTML as JavaScript.
Do not persist real credentials or data and do not claim the simulated sign-in protects data.

Record deployed URL, accepted Git SHA, deployment version, test results, security header evidence
and human release acceptance. This is public demo readiness only, not production authorization.

## Manual staging CD

The [staging workflow](../.github/workflows/staging-cd.yml) only runs on manual dispatch
from `main` in this repository. It does not rebuild, promote to production, or run on CI success.
Run `node --test scripts/staging-release.test.mjs` to check deployment identity and failure
handling locally. Preflight runs the same tests with synthetic responses and no credentials.

### Isolated staging CLI

The [staging manifest](../scripts/staging-tools/package.json) pins Wrangler 4.177.0 separately
from the Angular app. Its [lockfile](../scripts/staging-tools/package-lock.json) fixes the
transitive dependencies and integrity hashes. A Miniflare-only override selects `ws` 8.23.4
instead of 8.23.1 to address the [WebSocket advisories](https://github.com/advisories/GHSA-8862-65x6-997w).
Review the override when updating Wrangler. The root npm audit does not cover this separate tree.

From the repository root, verify the tools without GitHub or Cloudflare credentials:

```powershell
npm.cmd ci --prefix scripts/staging-tools --ignore-scripts --no-audit --no-fund
npm.cmd audit --prefix scripts/staging-tools --audit-level=high
node scripts/staging-tools/node_modules/wrangler/bin/wrangler.js --version
```

The approved job uses the npm bundled with the pinned Node release for this isolated install.
It disables lifecycle scripts and checks the CLI version before extracting the verified ZIP.
Only the before-check, local CLI invocation and after-check receive Cloudflare credentials.
The deploy step runs the installed entry point directly, never `npx` or a package install.
If installation or the version check fails, stop; do not fall back to an on-demand download.

### One-time setup and approval verification

The owner must configure this in GitHub **Settings → Environments → staging** before
adding any Cloudflare credentials or enabling use of the workflow:

1. Set **Required reviewers** to the project owner, `imman-dev1998`. Leave **Prevent
   self-review** unchecked so the owner can dispatch the run and then explicitly approve
   it. Uncheck **Allow administrators to bypass configured protection rules**. Select
   **Selected branches and tags** and add only the **Branch** rule `main`, with no tag rules.
2. Verify the saved settings in the UI and run the read-only check from a trusted checkout:
   `node scripts/staging-release.mjs gate`. It checks the reviewer, self-review,
   administrator bypass and branch policy through the GitHub API. It fails if the
   environment or a required setting is absent, different, or cannot be read. The same
   check runs before the workflow requests approval and again after approval before any
   Cloudflare step. Do not substitute a repository secret or remove the check if it fails.
3. In the verified **staging environment** only, add the variable `CLOUDFLARE_ACCOUNT_ID`
   and the secret `CLOUDFLARE_API_TOKEN`. Use a dedicated token with **Account → Workers
   Scripts → Edit** scoped to the account that owns the staging workers.dev subdomain.
   This is an account-scoped permission, not a Worker-only permission; the workflow
   fixes the Worker name and verifies the account subdomain and existing deployments
   before deploying. Do not add a global API key, zone permissions or production secrets.
4. Check that Cloudflare Workers Builds cannot automatically publish this staging Worker.
   Keep the Worker static-only, with no bindings, production routes or version preview URLs.
   Setting up or changing live infrastructure requires separate authorization.

### Promote a verified build

1. Confirm human acceptance of the commit and open its successful **CRM CI** run on
   `main`. Record the numeric run ID and full commit SHA. Select the run in
   **Actions → CRM staging CD → Run workflow**, using branch `main` and both values.
2. Review the preflight summary. It checks the CI workflow identity, event, repository,
   branch, success and SHA, then locates exactly one non-expired `crm-demo-<sha>` artifact.
   It verifies the original ZIP against GitHub's SHA-256 digest before extraction,
   rejects unsafe paths and unexpected file types, and checks the required static files,
   entry assets and header rules. If the seven-day artifact expired, obtain a new
   successful CI build of the **same accepted SHA** and select its run explicitly.
3. Approve the waiting **staging** job only after explicit release approval. It rechecks
   the gate, downloads the same artifact by ID and digest, installs the isolated tools,
   then verifies the original ZIP again before extraction. It records the active Cloudflare
   version and deploys that static output with the local Wrangler CLI. Only one staging
   promotion runs at a time; do not start another promotion or manual rollback in parallel.
4. Wrangler appends structured JSON lines to a fresh runner-temporary file
   (`WRANGLER_OUTPUT_FILE_PATH`). Only the path is passed to the next step. After a
   successful command, verification requires exactly one schema-v1 `deploy` record
   naming `crm-frontend-staging`, its sole staging URL and a valid `version_id`.
   The account subdomain is rechecked. Cloudflare's latest deployment must assign
   **100% to that exact version alone**. The deployment ID is recorded separately;
   neither a different active version nor a matching historical entry is sufficient.
   Missing or ambiguous evidence, API errors and traffic mismatches fail the job before
   smoke checks. A dry run cannot establish a deployed version.
5. Record the accepted SHA, run/artifact IDs and digest, staging URL, previous accepted
   version, new version and deployment ID, and smoke results. A green automated hosting
   check is not human release acceptance. Confirm applicable browser checks below.

### Smoke and acceptance checks

- The workflow runs `node scripts/staging-release.mjs smoke` against the fixed staging
  URL after deployment. It checks HTTPS, all public asset bytes against the CI archive,
  JavaScript/CSS MIME types, configured security headers, and SPA shell responses for
  all nine CRM routes plus `/demo-sign-in`. It rejects unexpected exposed files. The
  same command can be rerun from a checkout with the verified output in
  `dist/crm-frontend/browser` without Cloudflare credentials.
- In a fresh browser profile, open and refresh all nine routes and confirm the view
  actually renders. After the route settles, test demo sign-in and logout, keyboard
  focus, scoped axe checks, and fictional-data persistence. Check the console and
  network for CSP violations, MIME errors and unintended external requests.
- Retest the unresolved probes below separately. Record HTTP status and redirect
  location, the status/MIME/body type for a missing JS asset and `/_headers`, and the
  immediate vs. settled sign-in outcomes. The automated check reports known fallback
  and redirect behavior separately; it does not present those as fixed or approve
  outstanding risk. Unexpected content, asset/route/header regressions or browser
  regressions block acceptance pending review.

### Observed live v0.1.0 staging baseline (owner-provided)

All 30 public assets matched the CI artifact byte-for-byte. The nine routes and
refreshes, configured security headers, scoped axe checks, and settled-route demo
sign-in/logout passed. These are historical observations, not a deployment or live
test performed during CD implementation.

| ID | Unresolved observation |
| --- | --- |
| STG-01 | Plain HTTP did not redirect to HTTPS. Recheck independently of HTTPS and HSTS. |
| STG-02 | A missing asset returned `index.html` with status 200 instead of an asset 404. Record request mode and response type. |
| STG-03 | `/_headers` returned `index.html` with status 200. Reconfirm that the raw header file is not served. |
| STG-04 | Immediate demo sign-in during initialization could return to Pipeline; settled-route sign-in and logout worked. |

## Rollback

If a release fails, don't share the URL or continue rollout. From Cloudflare Workers & Pages,
select the application, Deployments, choose the last accepted version and roll back with owner's
authorization. Verify the restored version. On the initial release, disable the public route if
there is no safe rollback target. Previously loaded browser pages may need a refresh; browser-local
records are not rolled back by a static deployment. Preserve existing user-local demo data.
For staging, use the recorded **last accepted** version, not merely the latest version
ID in Cloudflare. With owner approval, open **Workers & Pages → crm-frontend-staging →
Deployments** and roll back that version to 100%. Rerun the automated and browser smoke
checks against its original artifact where retained, confirm the active version and
record the rollback deployment ID. If upload or identity verification fails, the Worker
may already have changed. Inspect the active version and traffic allocation before retrying
or rolling back. Do not treat a successful upload alone as a verified release. There is
no automated rollback.

## References

- [Cloudflare Workers Angular](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/angular/)
- [SPA routing](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/)
- [Static asset headers](https://developers.cloudflare.com/workers/static-assets/headers/)
- [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
- [Rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)
- [Angular security](https://angular.dev/best-practices/security)

## Staging CD re-review evidence (2026-12-31)

Local Windows working tree based on `b102535`, Node 26.14.0 and npm 11.21.3:

- **CD-01:** Credential-free `npm ci` with scripts disabled installed 44 packages without
  changing the staging lockfile. All 101 locked registry entries have SHA-512 integrity
  values, including Ubuntu and Windows platform packages. The initial isolated audit flagged
  three high-severity findings in the `ws` dependency chain. After the scoped patch override,
  a clean install and isolated audit reported zero vulnerabilities. The Angular manifest
  and lockfile were unchanged.
- **CD-02:** 26/26 credential-free Node tests passed, including missing, conflicting and
  mismatched identity, wrong account, API failures, split traffic and a stale matching
  deployment. The local CLI passed the Bash version check. A staging `--dry-run` read
  31 files with no bindings; the after-check rejected its versionless JSONL (exit 1).
- A temporary CLI stub and mocked API exercised the Bash-to-Node handoff. Missing and
  wrong-version CLIs failed. A failed publish propagated exit 42 without exporting a result;
  the after-check exited 0 for a matching version and 1 for a different version at 100%.
- Parsed the workflow and checked dispatch, permissions, approval dependency, exact SHA,
  artifact ID/digest, credential scope and verification order. A local ZIP fixture passed
  extraction with the correct digest and failed before extraction with an incorrect digest.

These are local checks, not hosted Actions results, live traffic evidence or release approval.
No deployment was performed.

## Local preparation evidence (2026-12-30)

Tested the local working-tree changes based on `d0a6fde` on Windows with Node 26.14.0,
local npm 11.21.3, Angular 22.3.4, Playwright 1.66.1, and axe-core 4.11.1. Existing
user changes in AGENTS.md and the DevOps agent definition were preserved.

- Added only the approved pinned axe-core test dependency and its lockfile entry.
- `npm audit --audit-level=high --json`: 0 known vulnerabilities (591 dependencies, as reported by npm).
- `npm run lint`: pass.
- `npm test -- --watch=false`: 130/130 pass across 15 test files.
- `npm run build -- --configuration production`: pass; existing non-blocking
  initial-bundle (692.32 kB vs 500 kB) and shell stylesheet (5.24 kB vs 4 kB) warnings.
  Generated index.html uses external scripts and CSS; `_headers` was copied into the output.
- `node scripts/verify-demo-build.mjs`: pass; nine routes and reloads, production
  interactions, demo sign-in navigation, strict-script CSP, missing non-navigation asset,
  no external requests or browser errors on the local loopback smoke server.
- `npm run test:e2e -- --workers=1 --retries=0 --reporter=dot`: 97/97 pass with
  `CRM_AXE_PATH` set to the pinned axe-core bundle (2.9 minutes); no retries.
  These are scoped automated accessibility checks, not a complete WCAG audit.
- `npx --yes wrangler@4.177.0 deploy --dry-run --outdir <temp>`: exit 0;
  read 31 static output files, no bindings; did not upload or deploy assets.
- `git diff --check`: pass (Git reports line-ending normalization notices only).

The initial sandbox browser runs could not access the installed Chromium executable; the
successful browser runs used the authorized local Windows environment. No application defect
was established by the restricted runs. The fresh lockfile install and CI on the hosted Linux
runner must pass on the eventual accepted commit; no hosted CI workflow was triggered here.
This historical record does not establish live TLS, headers, routing, or rollback. See the
separate v0.1.0 staging observations above. This is implementation evidence only, not
independent QA, human acceptance, or public release approval.
