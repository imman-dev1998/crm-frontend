import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DEFAULT_CRM_CURRENCY } from '../../../core/config/default-currency';
import { CRM_CLOCK } from '../../../core/local-date-provider';
import { CRM_STORAGE } from '../../../data-access/crm-storage';
import { CrmStore } from '../../../state/crm-store';
import { OverviewPage } from './overview-page';

describe('Overview first-use dataset (AC-01)', () => {
  it.each(['PHP', 'USD'] as const)('shows seed-date metrics in %s without FX', async (currency) => {
    const entries = new Map<string, string>();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: CRM_CLOCK, useValue: () => new Date(2026, 0, 15, 12) },
        {
          provide: CRM_STORAGE,
          useValue: {
            getItem: (key: string) => entries.get(key) ?? null,
            setItem: (key: string, value: string) => entries.set(key, value),
          },
        },
        ...(currency === 'USD' ? [{ provide: DEFAULT_CRM_CURRENCY, useValue: currency }] : []),
      ],
    });
    const fixture = TestBed.createComponent(OverviewPage);
    await fixture.whenStable();

    const element: HTMLElement = fixture.nativeElement;
    const kpis = Array.from(element.querySelectorAll('.kpi strong'), (value) => value.textContent);
    expect(kpis).toEqual([`${currency} 111,400.00`, `${currency} 52,700.00`, '6', '3']);
    expect(element.querySelector('.closing-metrics')?.textContent).toContain(
      `${currency} 49,000.00`,
    );
    expect(element.querySelector('.closing-metrics')?.textContent).toContain('67%');
    const data = TestBed.inject(CrmStore).data()!;
    expect(data.currency).toBe(currency);
    expect([
      data.contacts.length,
      data.salespeople.length,
      data.leads.length,
      data.opportunities.length,
      data.activities.length,
      data.communications.length,
    ]).toEqual([13, 4, 4, 9, 9, 3]);
  });
});
