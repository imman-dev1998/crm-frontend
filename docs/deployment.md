# CRM demo deployment

Scope: the existing Angular client-rendered, fictional-data demonstration. Actual authentication,
server-controlled persistence, external AI, and backend services are out of scope. Never enter or
publish real customer data, credentials, or secret configuration. Logout and refresh preserve the
browser-local CRM dataset; use the Settings reset control to clear demo data on a shared browser.

## Configuration and approval

- Host: Cloudflare Workers Static Assets (free plan, static assets only; no Worker script).
- Project/Worker name: `crm-frontend` (the dashboard name must match `wrangler.jsonc`).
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

`.github/workflows/ci.yml` checks relevant main branch pushes, pull requests targeting main,
and manual requests without deploying. It installs locked dependencies, audits advisories,
runs lint, Vitest, production build and the Chromium regression suite, and verifies compiled
assets with the same CSP and header rules in a loopback-only smoke-test server.
The audit command fails for high or critical advisories; review any remaining advisories for
actual release-blocking risks. The E2E runner enables the pinned axe-core 4.11.1 by setting
`CRM_AXE_PATH` explicitly, not by relying on an optional environment on the developer's PC.
A successful CI run archives only the browser output, named with the commit SHA, for seven days.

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

## First deployment: owner-controlled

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

## Rollback and future CD

If a release fails, don't share the URL or continue rollout. From Cloudflare Workers & Pages,
select the application, Deployments, choose the last accepted version and roll back with owner's
authorization. Verify the restored version. On the initial release, disable the public route if
there is no safe rollback target. Previously loaded browser pages may need a refresh; browser-local
records are not rolled back by a static deployment. Preserve existing user-local demo data.
Keep release identifiers and the ability to rebuild previous accepted revisions.

Future automated publishing is a separate approved change. Use a manual GitHub Actions promotion
workflow after successful CI, with a scoped deployment token stored in GitHub Secrets,
no frontend secrets, and explicit approval for promotion. Do not enable automatic deployment
on every push while the owner controls releases.

## References

- [Cloudflare Workers Angular](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/angular/)
- [SPA routing](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/)
- [Static asset headers](https://developers.cloudflare.com/workers/static-assets/headers/)
- [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
- [Rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)
- [Angular security](https://angular.dev/best-practices/security)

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
Live TLS, headers, routing, and rollback remain unverified until the owner deploys. This record
is implementation evidence only, not independent QA, human acceptance, or public release approval.
