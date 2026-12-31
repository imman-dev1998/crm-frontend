# Changelog

Notable changes are recorded here by release version. The frontend follows
Semantic Versioning independently of the backend. Changes can be versioned
and tagged without deploying the application.

## [0.1.0] - Unreleased

Initial CRM frontend demo baseline. The application uses fictional data
and simulated sign-in; it is not a production system for real customer data.

### Added

- Responsive Angular workspace with the approved shared ERP visual identity.
- Contacts and sales teams, lead management, opportunity pipeline, and activity tracking.
- Inbox communications, sales dashboard and reports, and simulated AI Assistant workflows.
- CRM settings, local data persistence, backup and reset controls.
- Optional simulated sign-in, accessible account menu and logout.
- Automated unit, integration, browser and accessibility checks.
- GitHub Actions quality gates and SHA-named static browser build artifacts.
- Cloudflare static-hosting configuration, security headers and deployment smoke checks.

### Verification

- The preceding baseline, commit [73703ea](https://github.com/imman-dev1998/crm-frontend/commit/73703ea27015633e8f3e029dc0d1e104ac55d80f), passed CI with 130 unit/integration
  tests and 97 Chromium browser tests, lint, production build and the local
  production smoke check.
- The versioned revision still requires its own successful CI run before
  release acceptance. No deployment is recorded.
