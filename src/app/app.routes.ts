import { inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import type { CanDeactivateFn, Routes } from '@angular/router';
import type { Observable } from 'rxjs';
import { PipelinePage } from './features/pipeline/pipeline-page';
import { canCloseRecordDraft } from './shared/record-form';
import {
  DEFAULT_WORKSPACE_PATH,
  DEMO_SIGN_IN_PATH,
  SETTINGS_NAVIGATION,
  WORKSPACE_NAVIGATION,
} from './layout/workspace-navigation';

const canLeaveRecordPage: CanDeactivateFn<{ canLeave(): boolean | Observable<boolean> }> = (page) =>
  page.canLeave();
// The persistent assistant can open record drafts even on pages without their own forms.
const canLeaveAssistantDraft: CanDeactivateFn<unknown> = () =>
  canCloseRecordDraft(inject(MatDialog));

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
  ...[...WORKSPACE_NAVIGATION, SETTINGS_NAVIGATION].map(({ path, label }) =>
    path === 'pipeline'
      ? { path, component: PipelinePage, data: { label }, canDeactivate: [canLeaveRecordPage] }
      : {
          path,
          data: { label },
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
              case 'settings':
                return import('./features/settings/settings-page').then((m) => m.SettingsPage);
              default:
                return import('./features/feature-placeholder').then((m) => m.FeaturePlaceholder);
            }
          },
        },
  ),
  { path: '**', redirectTo: DEFAULT_WORKSPACE_PATH },
];
