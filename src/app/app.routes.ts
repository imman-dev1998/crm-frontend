import { inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import {
  PRIMARY_OUTLET,
  Router,
  type CanActivateFn,
  type CanDeactivateFn,
  type Navigation,
  type Routes,
} from '@angular/router';
import type { Observable } from 'rxjs';
import { PipelinePage } from './features/pipeline/pipeline-page';
import { canCloseRecordDraft } from './shared/record-form';
import {
  DEFAULT_WORKSPACE_PATH,
  DEMO_SIGN_IN_PATH,
  ROLE_GRANTS_PATH,
  SETTINGS_NAVIGATION,
  transitionPersona,
  WORKSPACE_NAVIGATION,
} from './layout/workspace-navigation';
import { DemoSession } from './state/demo-session';
import { CrmStore } from './state/crm-store';

const canOpenWorkspaceModule: CanActivateFn = (route) => {
  const router = inject(Router);
  const session = inject(DemoSession);
  const requested = transitionPersona(router.currentNavigation()?.extras.info);
  if (requested && !inject(CrmStore).enabledPersona(requested.id)) return false;
  const persona = requested?.id ?? session.id();
  return (
    persona !== 'administrator' ||
    route.parent?.routeConfig?.path === SETTINGS_NAVIGATION.path ||
    router.createUrlTree(['/', SETTINGS_NAVIGATION.path])
  );
};

const canLeaveRecordPage: CanDeactivateFn<{ canLeave(): boolean | Observable<boolean> }> = (page) =>
  page.canLeave();
// The persistent assistant can open record drafts even on pages without their own forms.
const canLeaveAssistantDraft: CanDeactivateFn<unknown> = () =>
  canCloseRecordDraft(inject(MatDialog));

const canOpenRoleGrants: CanActivateFn = () =>
  inject(DemoSession).administrator() ||
  inject(Router).createUrlTree(['/', SETTINGS_NAVIGATION.path]);

export function targetsRoleGrants(navigation: Navigation | null): boolean {
  const target = navigation?.finalUrl ?? navigation?.initialUrl;
  const segments = target?.root.children[PRIMARY_OUTLET]?.segments;
  return segments?.[0]?.path === SETTINGS_NAVIGATION.path && segments[1]?.path === ROLE_GRANTS_PATH;
}

export const routes: Routes = [
  { path: '', redirectTo: DEFAULT_WORKSPACE_PATH, pathMatch: 'full' },
  {
    path: DEMO_SIGN_IN_PATH,
    loadComponent: () =>
      import('./features/demo-sign-in/demo-sign-in-page/demo-sign-in-page.component').then(
        (m) => m.DemoSignInPageComponent,
      ),
  },
  // Use the shell's navigation definitions for route labels; Pipeline stays eager regardless of the landing page.
  ...WORKSPACE_NAVIGATION.map(({ path, label }) =>
    path === 'pipeline'
      ? {
          path,
          component: PipelinePage,
          data: { label },
          canActivate: [canOpenWorkspaceModule],
          canDeactivate: [canLeaveRecordPage],
        }
      : {
          path,
          data: { label },
          canActivate: [canOpenWorkspaceModule],
          ...(path === 'contacts' ||
          path === 'inbox' ||
          path === 'overview' ||
          path === 'sales-teams' ||
          path === 'leads' ||
          path === 'activities'
            ? { canDeactivate: [canLeaveRecordPage] }
            : { canDeactivate: [canLeaveAssistantDraft] }),
          loadComponent: () => {
            switch (path) {
              case 'overview':
                return import('./features/overview/overview-page/overview-page').then(
                  (m) => m.OverviewPage,
                );
              case 'reports':
                return import('./features/reports/reports-page/reports-page').then(
                  (m) => m.ReportsPage,
                );
              case 'inbox':
                return import('./features/inbox/inbox-page').then((m) => m.InboxPage);
              case 'activities':
                return import('./features/activities/activities-page').then(
                  (m) => m.ActivitiesPage,
                );
              case 'leads':
                return import('./features/leads/leads-page').then((m) => m.LeadsPage);
              case 'contacts':
                return import('./features/contacts/contacts-page').then((m) => m.ContactsPage);
              case 'sales-teams':
                return import('./features/sales-teams/sales-teams-page').then(
                  (m) => m.SalesTeamsPage,
                );
              default:
                return import('./features/feature-placeholder').then((m) => m.FeaturePlaceholder);
            }
          },
        },
  ),
  {
    path: SETTINGS_NAVIGATION.path,
    data: { label: SETTINGS_NAVIGATION.label },
    children: [
      {
        path: '',
        pathMatch: 'full',
        canActivate: [canOpenWorkspaceModule],
        canDeactivate: [canLeaveAssistantDraft],
        loadComponent: () =>
          import('./features/settings/settings-page').then((m) => m.SettingsPage),
      },
      {
        path: ROLE_GRANTS_PATH,
        canActivate: [canOpenRoleGrants],
        loadComponent: () =>
          import('./features/settings/role-grants-page').then((m) => m.RoleGrantsPage),
      },
    ],
  },
  { path: '**', redirectTo: DEFAULT_WORKSPACE_PATH },
];
