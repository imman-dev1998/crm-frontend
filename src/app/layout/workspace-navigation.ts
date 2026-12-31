import { demoPersona, type DemoPersonaId } from '../domain/demo-persona';

export const WORKSPACE_NAVIGATION = [
  { path: 'overview', label: 'Overview', icon: 'M3 10l9-7 9 7v10H3zM9 20v-6h6v6' },
  {
    path: 'pipeline',
    label: 'Pipeline',
    icon: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 4v16m6-16v16M3 10h6m6 4h6',
  },
  {
    path: 'leads',
    label: 'Leads',
    icon: 'M9 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3 19v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M19 8v6m-3-3h6',
  },
  {
    path: 'contacts',
    label: 'Contacts',
    icon: 'M9 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM2.5 20v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2M17 5a3 3 0 0 1 0 6m4.5 9v-2a5 5 0 0 0-4-4.9',
  },
  {
    path: 'activities',
    label: 'Activities',
    icon: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM16 3v4M8 3v4M3 10h18',
  },
  {
    path: 'sales-teams',
    label: 'Sales teams',
    icon: 'M9 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM2.5 20v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2M17 5a3 3 0 0 1 0 6m4.5 9v-2a5 5 0 0 0-4-4.9',
  },
  { path: 'reports', label: 'Reports', icon: 'M4 3v17h17M8 16v-5m5 5V6m5 10V9' },
  { path: 'inbox', label: 'Inbox', icon: 'M4 5h16l2 10v5H2v-5zM2 15h6l2 3h4l2-3h6' },
] as const;

export const SETTINGS_NAVIGATION = {
  path: 'settings',
  label: 'Settings',
  icon: 'M10 3h4l1 3 3 1 3 2v4l-3 2-1 3-3 3h-4l-1-3-3-1-3-2V9l3-2 3-1zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
} as const;

export const DEFAULT_WORKSPACE_PATH = 'overview';
export const DEMO_SIGN_IN_PATH = 'demo-sign-in';
export const DEMO_SIGN_IN_SUCCESS = Symbol('Demo sign-in completed');
export const ROLE_GRANTS_PATH = 'role-grants';
export const RETURN_FROM_ROLE_GRANTS = Symbol('Return from Role grants');
const PERSONA_TRANSITION = Symbol('Demo persona transition');

export function personaTransition(persona: DemoPersonaId) {
  return { [PERSONA_TRANSITION]: persona };
}

export function transitionPersona(info: unknown) {
  if (typeof info === 'object' && info !== null && PERSONA_TRANSITION in info) {
    return demoPersona(info[PERSONA_TRANSITION]);
  }
  return undefined;
}
