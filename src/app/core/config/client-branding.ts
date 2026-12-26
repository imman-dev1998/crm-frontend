import { InjectionToken } from '@angular/core';

export interface ClientBranding {
  readonly displayName: string;
}

export const CLIENT_BRANDING = new InjectionToken<ClientBranding>('Client branding', {
  providedIn: 'root',
  factory: () => ({ displayName: 'CRM' }),
});
