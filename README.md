# CRM Frontend

A responsive, Angular-based CRM demonstration for customer relationships, sales pipelines, activities, communications, reports, settings, and a simulated AI Assistant.

This project uses fictional seed data and browser-local persistence. It does not provide real authentication, server-side authorization, backend services, or external AI integration. Do not enter or publish real customer data or credentials.

## Project documentation

- [MVP requirements](docs/requirements.md)
- [Approved requirements analysis](docs/requirements-analysis.md)
- [Architecture](docs/architecture.md)
- [Architecture decisions](docs/decisions.md)
- [Development plan](docs/development-plan.md)
- [Deployment guide](docs/deployment.md)
- [Changelog](CHANGELOG.md)

The documents in `docs/` are the source of truth for the MVP scope and approved implementation decisions.

## Technology

- Angular 22.3
- TypeScript 6
- Angular Material and CDK
- Angular Signals and standalone components
- RxJS
- Vitest and Angular TestBed
- Playwright and axe-core
- Cloudflare Workers Static Assets

## Prerequisites

- Node.js 26.14.0, as pinned by `.nvmrc`
- npm 12.2.3, as pinned by `package.json`
- A Chromium browser for Playwright tests

Use the project-local Angular CLI through npm scripts. Keep `package-lock.json` committed and use it for reproducible installs.

## Install

```bash
npm ci
```

## Development server

Start the local development server:

```bash
npm start
```

Open `http://localhost:4200/`. The application reloads when source files change.

## Available scripts

| Command | Purpose |
| --- | --- |
| `npm start` | Start the Angular development server |
| `npm run build` | Create a development build |
| `npm run build -- --configuration production` | Create an optimized production build |
| `npm test -- --watch=false` | Run unit and integration tests once |
| `npm run lint` | Lint TypeScript and Angular templates |
| `npm run test:e2e` | Run Playwright Chromium tests |

## Unit and integration tests

```bash
npm test -- --watch=false
```

Vitest runs through the Angular unit-test builder and covers application state, services, components, and domain behavior.

## End-to-end tests

Install the Chromium build matching the pinned Playwright version:

```bash
npx playwright install chromium
npm run test:e2e
```

Playwright starts the Angular application on `127.0.0.1:4201` and stops it after the test run. This test server is independent of the development server on port 4200.

The E2E suite includes scoped automated accessibility checks through axe-core. Set `CRM_AXE_PATH` explicitly to the pinned browser bundle:

**macOS/Linux:**

```bash
CRM_AXE_PATH="$(pwd)/node_modules/axe-core/axe.min.js" npm run test:e2e
```

**Windows PowerShell:**

```powershell
$env:CRM_AXE_PATH = (Resolve-Path node_modules/axe-core/axe.min.js).Path
npm.cmd run test:e2e
```

Automated axe checks supplement, but do not replace, a manual WCAG 2.2 AA review.

For a scoped change, run the affected Playwright specs with axe enabled. The `verify` CI job
uses targeted browser coverage for explicitly mapped pull requests and full coverage for
unmapped, high-risk, `main`, and manual runs. See [CI and release gates](docs/deployment.md#ci-and-release-gates)
for selection rules and the exact-revision release requirement.

## Production build

```bash
npm run build -- --configuration production
```

The generated application is written to `dist/crm-frontend/browser/`.

The repository includes `wrangler.jsonc` for Cloudflare Workers Static Assets and `public/_headers` for static response security headers. Review [the deployment guide](docs/deployment.md) before deployment.

## Data and sign-in behavior

- CRM records are fictional demo data.
- Data is stored locally in the browser and isolated from presentation components.
- Logging out does not erase browser-local CRM records.
- Use the CRM Settings reset control to clear demo data on a shared browser.
- Optional demo sign-in selects a fictional persona without credentials. Visibility is simulated, not authorization. Casey can revoke or restore non-admin previews via Settings → User grants. Persona switches, logout and refresh do not rewrite saved data.
- Settings saves the Pipeline default, automatic stage probability and Assistant availability explicitly. The Assistant is available only when enabled and signed out. Valid legacy snapshots load without rewriting; once saved in the extended version-1 format, they cannot be reopened in older strict-reader builds.

## Code scaffolding

Generate an Angular component with the project-local CLI:

```bash
npx ng generate component component-name
```

For all available generators:

```bash
npx ng generate --help
```

## Development conventions

- Use strict TypeScript and standalone Angular components.
- Keep features based on the approved architecture in `docs/architecture.md`.
- Keep presentation separate from state, business rules, and data access.
- Use Angular signals for application state and keep mock data outside components.
- Preserve the existing UI/UX and approved MVP behavior.
- Do not introduce backend, ERP, external AI, credentials, or real customer data into the demo.

See [AGENTS.md](AGENTS.md) for the complete repository development standards and workflow.

## Additional resources

- [Angular documentation](https://angular.dev)
- [Angular CLI reference](https://angular.dev/tools/cli)
- [Angular Material](https://material.angular.dev)
- [Vitest](https://vitest.dev)
- [Playwright](https://playwright.dev)
