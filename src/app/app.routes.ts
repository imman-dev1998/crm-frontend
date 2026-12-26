import { Routes } from '@angular/router';
import { PipelinePage } from './features/pipeline/pipeline-page';
import {
  DEFAULT_WORKSPACE_PATH,
  SETTINGS_NAVIGATION,
  WORKSPACE_NAVIGATION,
} from './layout/workspace-navigation';

export const routes: Routes = [
  { path: '', redirectTo: DEFAULT_WORKSPACE_PATH, pathMatch: 'full' },
  ...[...WORKSPACE_NAVIGATION, SETTINGS_NAVIGATION].map(({ path, label }) =>
    path === DEFAULT_WORKSPACE_PATH
      ? { path, component: PipelinePage, data: { label } }
      : {
          path,
          data: { label },
          loadComponent: () =>
            import('./features/feature-placeholder').then((m) => m.FeaturePlaceholder),
        },
  ),
  { path: '**', redirectTo: DEFAULT_WORKSPACE_PATH },
];
