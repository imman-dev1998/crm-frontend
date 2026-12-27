import { DOCUMENT } from '@angular/common';
import { InjectionToken, inject } from '@angular/core';

export const CRM_STORAGE_KEY = 'relay-crm-angular-v1';

export const CRM_STORAGE = new InjectionToken<Pick<Storage, 'getItem' | 'setItem'>>(
  'CRM browser storage',
  {
    factory: () => {
      const document = inject(DOCUMENT);
      // Access to localStorage itself can throw, so open it inside each guarded operation.
      const storage = () => {
        if (!document.defaultView) throw new Error('No browser storage');
        return document.defaultView.localStorage;
      };
      return {
        getItem: (key) => storage().getItem(key),
        setItem: (key, value) => storage().setItem(key, value),
      };
    },
  },
);
