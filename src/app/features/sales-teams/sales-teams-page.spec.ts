import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { DEFAULT_CRM_CURRENCY } from '../../core/config/default-currency';
import { CRM_STORAGE } from '../../data-access/crm-storage';
import { SalesTeamsPage } from './sales-teams-page';

it.each(['PHP', 'USD'])('shows only open amounts by owner in %s', async (currency) => {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: CRM_STORAGE, useValue: { getItem: () => null, setItem: vi.fn() } },
      { provide: DEFAULT_CRM_CURRENCY, useValue: currency },
    ],
  });
  const fixture = TestBed.createComponent(SalesTeamsPage);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  expect(Array.from(root.querySelectorAll('strong'), (x) => x.textContent)).toEqual([
    '1',
    currency + ' 18,000.00',
    '2',
    currency + ' 40,600.00',
    '2',
    currency + ' 38,300.00',
    '1',
    currency + ' 14,500.00',
  ]);
  const search = root.querySelector('input')!;
  search.value = 'mANAGER';
  search.dispatchEvent(new Event('input'));
  await fixture.whenStable();
  expect(root.querySelectorAll('section')).toHaveLength(1);
  expect(root.textContent).toContain('Jamie Lee');
});
