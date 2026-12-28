import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { DEFAULT_CRM_CURRENCY } from '../core/config/default-currency';
import { CRM_CLOCK } from '../core/local-date-provider';
import { CRM_STORAGE } from '../data-access/crm-storage';
import { SalesRecordActions } from '../features/sales-records/sales-record-actions';
import { CrmStore } from '../state/crm-store';
import type { SalesRecordFormData } from './sales-record-form';

const kinds = ['lead', 'opportunity', 'conversion'] as const;
const currencies = ['PHP', 'USD'] as const;
const cases = currencies.flatMap((currency) => kinds.map((kind) => ({ currency, kind })));

describe.each(cases)('$currency $kind amounts (AC-24)', ({ currency, kind }) => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [
        { provide: DEFAULT_CRM_CURRENCY, useValue: currency },
        { provide: CRM_CLOCK, useValue: () => new Date(2026, 0, 1, 12) },
        { provide: CRM_STORAGE, useValue: { getItem: () => null, setItem: vi.fn() } },
        { provide: Router, useValue: { navigate: vi.fn().mockResolvedValue(true) } },
      ],
    });
    const store = TestBed.inject(CrmStore);
    const qualified = store.data()!.leads.find((lead) => lead.status === 'Qualified')!;
    const data: SalesRecordFormData =
      kind === 'conversion' ? { kind, record: qualified } : { kind, contactId: 'c1' };
    const instance = TestBed.inject(SalesRecordActions).open(data).componentInstance;
    instance['form'].controls.title.setValue('Monetary test record');
    return { instance, store, form: instance['form'] };
  }

  it.each([
    ['0.00', 0],
    ['1.2', 120],
    ['999,999,999.99', 99_999_999_999],
  ] as const)('stores %s as %s minor units', (amount, expected) => {
    const { instance, store, form } = setup();
    expect(form.controls.expectedCloseDate.value).toBe('2026-01-31');
    form.controls.amount.setValue(amount);
    instance['save']();
    const data = store.data()!;
    expect(data.currency).toBe(currency);
    expect((kind === 'lead' ? data.leads : data.opportunities).at(-1)?.valueMinor).toBe(expected);
  });

  it('rejects invalid monetary precision and ranges without persisting', () => {
    const { instance, store, form } = setup();
    const before = store.data();
    for (const amount of ['-0.01', '1,000,000,000.00', '1.001']) {
      form.controls.amount.setValue(amount);
      expect(form.controls.amount.invalid).toBe(true);
      instance['save']();
      expect(store.data()).toBe(before);
    }
  });
});
