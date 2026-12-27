import { InjectionToken } from '@angular/core';
import type { Currency } from '../../domain/crm';

/** Override with USD in application providers to change first-use and reset seeds. */
export const DEFAULT_CRM_CURRENCY = new InjectionToken<Currency>('Default CRM currency', {
  factory: () => 'PHP',
});
