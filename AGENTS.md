
# CRM — Frontend Development

## Project Context

- This repository contains the CRM frontend only.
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
- [Approved development milestones](docs/development-plan.md)

Original references:

- docs/references/old/relay-crm.html
- docs/references/old/relay-crm-documentation.pdf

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

  
## Technical References

- [Angular documentation](https://angular.dev)
- [Angular Style Guide](https://angular.dev/style-guide)
- [Angular Material documentation](https://material.angular.dev)
- Verify guidance against the project's installed versions.
- Do not override approved architectural decisions without human approval.
- Use the official angular-developer skill when working on Angular-related tasks. Follow the approved project architecture and development standards if its recommendations differ.

  
Additional architectural decisions require human approval.

## Development Standards

- Write maintainable, performant, accessible and type-safe code.
- Inspect relevant files before implementation.
- Follow the approved architecture and project requirements.
- Report conflicts and obtain approval before deviating.
- Separate presentation, state, business rules and data access.
- Reuse existing components and services.
- Avoid unnecessary abstractions and dependencies.
- Keep mock data outside presentation components.

### Naming Conventions

- Follow the Angular Style Guide and approved project naming conventions.
- Use kebab-case for source files, directories, routes, and CSS classes.
- Use PascalCase for classes, interfaces, and types.
- Use camelCase for variables, properties, methods, and functions.
- Use uppercase snake_case for fixed constants.
- Use the app- prefix for component selectors and the configured camelCase convention for attribute directives.
- Keep component, template, stylesheet, and test filenames consistent. Use .spec.ts for unit tests.
- Use business-domain names for feature folders and descriptive names for reusable components and services.
- Avoid temporary or milestone-specific names in permanent application and infrastructure identifiers.
- Preserve existing public routes, persistence keys, and deployment identifiers unless an approved migration requires changes.
- Check naming consistency during code review. Do not rename unrelated files solely for style.

### TypeScript

- Use strict type checking and typed domain models.
- Prefer inferred types when obvious.
- Avoid explicit `any`; use `unknown` when appropriate.
- Narrow unknown values through type guards or runtime validation.
- Avoid unsafe type assertions and unnecessary non-null assertions.
- Define explicit types for shared contracts, service boundaries, and API responses.

### Angular

- Use standalone components without redundant `standalone: true`.
- Rely on Angular 22's default OnPush change detection.
- Keep Pipeline eager-loaded and secondary features lazy-loaded.
- Declare host bindings and listeners in the decorator's `host` object.
- Use `NgOptimizedImage` for eligible static images, excluding inline base64 images.

### Components

- Keep each component focused on one responsibility.
- Prefer `input()` and `output()` over property decorators.
- Use `model()` for genuine two-way component bindings.
- Prefer inline templates for small components.
- Use typed Reactive Forms with shared validation rules.
- Do not adopt Signal Forms without architectural approval.
- Prefer direct class and style bindings over `ngClass` and `ngStyle`.
- Import only required directives and pipes rather than CommonModule.
- Resolve external template and stylesheet paths relative to the component file.

### State Management

- Use signals for component state and the approved shared CRM store.
- Use `computed()` for read-only derived state.
- Use `linkedSignal()` when writable dependent state must reset or synchronize with its source.
- Keep state transformations pure and predictable.
- Update signals using `set()` or `update()` without mutating existing state.
- Prefer AsyncPipe or toSignal() over manual subscriptions.
- Use takeUntilDestroyed() for subscriptions tied to a component or directive's lifetime.
- Reserve effect() for legitimate side effects. Prefer computed() or linkedSignal() for derived state instead of synchronizing signals through effects.

### Templates

- Keep templates simple and move complex logic into TypeScript.
- Use built-in `@if`, `@for` and `@switch` control flow.
- Use stable tracking keys in `@for`.
- Prefer AsyncPipe for rendering observables.
- Expose required values from the component instead of relying on unsupported globals.

### Services

- Design services around a single responsibility.
- Prefer `@Service()` for new root-level singleton services.
- Use `@Injectable()` where specialized dependency injection requires it.
- Prefer `inject()` for dependency injection.

### Accessibility

- Target WCAG 2.2 AA compliance.
- Ensure keyboard navigation, visible focus, accessible names and sufficient color contrast.
- Prefer semantic HTML and appropriate ARIA attributes.
- Run available axe accessibility checks and manually verify keyboard interactions.
- Report accessibility failures or checks that could not be run.
- Provide keyboard-accessible alternatives for drag-and-drop interactions.

### Applying Standards

- Apply these standards to new or modified code.
- Do not refactor unrelated code solely to enforce these conventions.
- Obtain approval before introducing dependencies or changing approved architectural decisions.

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
6. Update affected documentation when implementation,
   configuration, architecture, or workflow changes make
   existing documentation inaccurate or incomplete.
7. Resolve blocking findings within the approved scope
   before marking work complete. Report unresolved
   blockers and distinguish them from optional improvements.

During implementation:

1. Follow the approved plan without repeatedly requesting approval for actions within its scope.
2. Request new approval if the scope, architecture, dependencies, or requirements need to change.
3. Keep changes focused.
4. Preserve unrelated functionality.
5. Add or update relevant automated tests.
6. Respect tool permissions and Git restrictions.


After implementation:

1. Execute verification according to the Testing and Verification Strategy below. Reuse valid test evidence and avoid duplicate checks unless relevant changes require them.
2. Report actual verification results.
3. List changed files.
4. Explain significant technical decisions.
5. Report assumptions, blockers and unresolved issues.

### Testing and Verification Strategy

- During implementation, run the smallest sufficient tests for the changed behavior and directly affected dependencies. Record the scope and reuse successful evidence if the relevant inputs have not changed.
- Before accepting a feature or fix, require lint, the full unit suite, a production build, and applicable browser and accessibility checks. Reuse valid CI evidence instead of repeating equivalent local checks.
- In CI, keep the `verify` job on pull requests to `main`, pushes to `main`, and manual runs. Narrow only the browser suite for explicitly mapped, low-risk pull requests; retain the workspace and axe baseline, locked install, dependency audit, lint, full unit suite, production build, and production asset smoke test.
- Use full browser regression when a change affects shared or high-risk behavior, configuration, security controls, or test infrastructure, or when the impact or comparison cannot be established. All `main` promotion candidates require full regression and applicable accessibility and security verification on the exact revision. See [CI and release gates](docs/deployment.md#ci-and-release-gates).
- Preserve independent code review and QA verification for application code changes.
- Do not repeat successful checks without relevant changes or new evidence.
- Report actual verification results and any checks that could not run.

## Agent Workflow and Handoffs

- Use only the agents necessary for the current task.
- Involve the Business Analyst, Software Architect, and Web Designer as required before human approval of the implementation plan.
- For all application code changes, follow this mandatory sequence: Frontend/Backend Developer → Code Reviewer → QA Engineer → Human Acceptance. Scale the review and testing effort according to the scope and risk of the changes. Do not skip independent code review or QA without explicit human authorization. Involve the Security Engineer for security-sensitive work and the DevOps Engineer for CI/CD, infrastructure, and releases. Consult the Project Advisor when guidance is needed.
- Return implementation defects to the responsible developer and unresolved requirements or architectural decisions to the appropriate specialist.
- After each implementation milestone, perform one independent QA verification of the applicable acceptance criteria before marking it complete. Defer checks that depend on unimplemented milestones.
- Repeat verification only when a defect is corrected, relevant implementation changes, or previously unavailable evidence becomes available.
- During follow-up reviews, verify previously reported blocking findings and directly affected regressions. Do not restart the full review. Report new defects only when they genuinely block the approved scope. Defer optional improvements to separate tasks. When all applicable acceptance criteria are verified and blocking findings are resolved, recommend human acceptance and stop.
- Separate blocking findings from optional improvements. Do not expand the approved scope.
- Require human approval before substantial unapproved implementation, scope changes, commits, pushes, and deployments as applicable. Once approved, proceed within the approved scope without repeated approval. Never automatically invoke another agent without approval.
- Provide a handoff only when required to complete the approved work or its verification. Otherwise report completion and use "Next: None".
- Mark a milestone complete only after applicable acceptance
  criteria are verified, blocking findings are resolved,
  required verification evidence is recorded, and human
  acceptance is obtained.  
- The Project Advisor is an optional entry point for general
  questions, investigations, recommendations, and agent selection.
- The Project Advisor may answer informational questions directly
  without initiating the implementation workflow.
- The Project Advisor must not implement changes or automatically
  invoke other agents.
- When human approval is required, identify both the approval needed and the agent responsible for executing the task after approval.


### Handoff Output

At the end of your response, include:

- Task status: Completed, Blocked, or Needs revision.
- Next: Name the responsible agent or human action.
- Reason for the recommendation.
- When another workflow step is required, provide a copy-ready prompt containing the relevant scope, findings, files, and verification requirements.
- When no further action is required, report "Next: None" and omit the handoff prompt.
- When handing off to another agent, recommend a model and reasoning effort based on task complexity, risk, and required depth. Prefer the least expensive option sufficient for the task. Use only available models and briefly justify the recommendation.

Stop and wait for the user's instruction.

Do not claim unfinished or unverified work is complete.

## Git Restrictions

- Do not commit or push without approval.
- Do not perform destructive Git operations.
- Do not modify unrelated branches.

## Deployment and Release Rules

- Require human approval before deployment or live infrastructure changes.
- Deploy only accepted, version-controlled revisions that pass applicable release checks.
- Use reproducible builds and environment-specific configuration.
- Never expose secrets or sensitive data in source code or deployment artifacts.
- Verify deployed application functionality and routing through smoke tests.
- Document deployment configuration, release results, and rollback procedures.
- Do not incur hosting or infrastructure costs without approval.
- Until backend integration is complete, deploy the CRM only as a fictional-data demonstration, not as a production system for real customer data.
- Require a scoped security assessment before the initial public deployment and after security-sensitive changes. Resolve release-blocking vulnerabilities before deployment. Reassess only affected security controls unless a broader review is justified.

## Security

- Never hardcode credentials or API keys.
- Do not expose sensitive data.
- Frontend validation is not production authorization.
- Do not claim simulated features are production-ready.


## Context Routing

- Read the authoritative documentation relevant to the
  current task and its affected dependencies.
- Use targeted sections where sufficient. Read additional
  context when necessary to resolve dependencies,
  inconsistencies, or uncertainties.
- Avoid repeatedly loading unchanged documentation when
  the relevant context is already available.

| Task | Primary references |
|---|---|
| Requirements and business rules | docs/requirements.md, docs/requirements-analysis.md |
| Architecture and technical decisions | docs/architecture.md, docs/decisions.md |
| Milestone implementation | Relevant section of docs/development-plan.md and applicable requirements |
| UI/UX implementation | Original prototype, applicable requirements and approved MVP decisions |
| Code review | Changed files, affected dependencies, applicable requirements and ADRs |
| QA verification | Applicable acceptance criteria, milestone verification requirements and relevant tests |

Always respect the Source of Truth and approved decisions.
Context routing does not override mandatory instructions
or verification requirements.




