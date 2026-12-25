
# Relay CRM — Frontend Development

## Project Context

- This repository contains the Relay CRM frontend only.
- Develop an Angular Single Page Application using TypeScript.
- The backend will be developed in a separate Git repository.
- The frontend must operate independently using mock data.
- Follow a human-led, AI-assisted development methodology.

## Development Environment

- Windows host operating system.
- Visual Studio Code.
- Native Node.js and npm development environment.
- Use the project-local Angular CLI.
- Do not introduce Docker or container configuration.
- Maintain reproducible dependency installations.
- Preserve package-lock.json.

## Source of Truth

- [MVP requirements and acceptance criteria](docs/requirements.md)
- [Approved MVP decisions](docs/requirements-analysis.md#9-original-findings-and-approved-mvp-decisions)
- [Approved architecture](docs/architecture.md) and [ADR-01 through ADR-20](docs/decisions.md)

Original references:

- docs/references/relay-crm.html
- docs/references/relay-crm-documentation.pdf

Preserve the original prototype's UI/UX, functional requirements,
business rules and workflows except where approved MVP decisions
explicitly supersede prototype behavior.

Do not modify original reference files.

Identify and report conflicting or undefined requirements.
Do not invent functionality.

## Technical Direction

- Angular 22.x SPA in a single workspace at the repository root.
- Client-side rendering.
- TypeScript strict mode.
- Standalone components.
- Feature-based architecture.
- Angular Router: eager Pipeline, lazy secondary screens, dialogs for records.
- Angular Signals with one shared CRM store and focused feature actions.
- Typed Reactive Forms with shared validation and domain rules.
- Angular Material with a custom SCSS theme. Prefer prebuilt components
  and supported theming APIs. Use CDK for drag and drop, native CSS for
  charts and the prototype SVG icons.
- Isolate fictional seed data and versioned LocalStorage behind the
  local CRM repository and storage adapter. Leave prototype storage untouched.
- Vitest and Angular TestBed for unit and integration tests; Playwright
  for browser workflows.

Additional architectural decisions require human approval.

## Development Standards

- Inspect relevant files before implementation.
- Follow the approved architecture.
- Separate presentation, state, business rules and data access.
- Use typed domain models and typed forms.
- Reuse existing components and services where appropriate.
- Avoid explicit any unless justified.
- Avoid unnecessary abstractions and dependencies.
- Keep mock data outside presentation components.

## Scope Restrictions

- Implement only the requested functionality.
- Preserve unrelated code and existing behavior.
- Do not redesign the UI without approval.
- Do not implement backend functionality.
- Do not introduce ERP functionality.
- Do not connect external AI services.
- Keep the AI Assistant simulated.
- Use fictional development data only.
- Do not install dependencies without approval.

## Implementation Workflow

Before implementation:

1. Inspect relevant files.
2. Identify applicable requirements.
3. Identify affected components and dependencies.
4. Propose a plan for substantial changes.
5. Wait for human approval.

During implementation:

1. Follow the approved plan.
2. Keep changes focused.
3. Preserve unrelated functionality.
4. Add or update relevant automated tests.

After implementation:

1. Run applicable build and test commands.
2. Report actual verification results.
3. List changed files.
4. Explain significant technical decisions.
5. Report assumptions, blockers and unresolved issues.

## Git Restrictions

- Do not commit or push without approval.
- Do not perform destructive Git operations.
- Do not modify unrelated branches.

## Security

- Never hardcode credentials or API keys.
- Do not expose sensitive data.
- Frontend validation is not production authorization.
- Do not claim simulated features are production-ready.
