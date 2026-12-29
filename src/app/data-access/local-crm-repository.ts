import { Service, inject } from '@angular/core';
import { DEFAULT_CRM_CURRENCY } from '../core/config/default-currency';
import { LocalDateProvider } from '../core/local-date-provider';
import type { CrmData } from '../domain/crm';
import { toLocalDate } from '../domain/local-date';
import { deserializeSnapshot, serializeSnapshot } from './crm-snapshot';
import { CRM_STORAGE, CRM_STORAGE_KEY } from './crm-storage';
import { seedCrm } from './fictional-seed';

export type PersistenceStatus = 'stored' | 'session-only' | 'invalid-data';

export type CrmLoad =
  | { readonly status: 'invalid-data'; readonly data: null }
  | { readonly status: 'stored' | 'session-only'; readonly data: CrmData };

/** Owns the Angular snapshot key and decides when it is safe to write to it. */
@Service()
export class LocalCrmRepository {
  private readonly storage = inject(CRM_STORAGE);
  private readonly dates = inject(LocalDateProvider);
  private readonly defaultCurrency = inject(DEFAULT_CRM_CURRENCY);
  private mayWrite = false;

  load(): CrmLoad {
    // A failed read must not turn an unknown stored value into an apparently empty dataset.
    this.mayWrite = false;
    let raw: string | null;
    try {
      raw = this.storage.getItem(CRM_STORAGE_KEY);
    } catch {
      return { status: 'session-only', data: this.newDataset() };
    }
    if (raw === null) {
      this.mayWrite = true;
      const data = this.newDataset();
      return { status: this.save(data), data };
    }

    const data = deserializeSnapshot(raw);
    if (!data) return { status: 'invalid-data', data: null };

    this.mayWrite = true;
    return { status: 'stored', data };
  }

  save(data: CrmData): 'stored' | 'session-only' {
    return this.mayWrite ? this.write(data) : 'session-only';
  }

  /** Only a confirmed reset may attempt to replace an unreadable or invalid snapshot. */
  reset(confirmed: boolean, current: CrmLoad): CrmLoad {
    if (!confirmed) return current;
    const data = this.newDataset();
    const status = this.write(data);
    if (status === 'stored') this.mayWrite = true;
    // Keep the invalid-data warning when the corrupt value could not be replaced.
    if (status === 'session-only' && current.status === 'invalid-data') return current;
    return { status, data };
  }

  backup(data: CrmData): string {
    return serializeSnapshot(data);
  }

  private newDataset(): CrmData {
    return seedCrm(toLocalDate(this.dates.now()), this.defaultCurrency);
  }

  private write(data: CrmData): 'stored' | 'session-only' {
    try {
      this.storage.setItem(CRM_STORAGE_KEY, serializeSnapshot(data));
      return 'stored';
    } catch {
      return 'session-only';
    }
  }
}
