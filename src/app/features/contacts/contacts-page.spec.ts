import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ContactsPage } from './contacts-page';
import { CRM_STORAGE } from '../../data-access/crm-storage';
import { CrmStore } from '../../state/crm-store';

describe('ContactsPage', () => {
  let component: ContactsPage;
  let fixture: ComponentFixture<ContactsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ContactsPage],
      providers: [{ provide: CRM_STORAGE, useValue: { getItem: () => null, setItem: vi.fn() } }],
    }).compileComponents();

    fixture = TestBed.createComponent(ContactsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('includes closed opportunities in contact counts and updates after an edit', async () => {
    const store = TestBed.inject(CrmStore);
    const contact = store.data()!.contacts.find((c) => c.id === 'c13')!;
    component['query'].set('BLUEPORT');
    expect(component['rows']().map((row) => row.count)).toEqual([1]);
    expect(store.saveContact({ ...contact, company: 'Other' })).toBe('saved');
    component['query'].set('other');
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Other');
  });

  it('blocks deletion for a lead alone or a closed opportunity alone', () => {
    const store = TestBed.inject(CrmStore);
    for (const id of ['c9', 'c13']) expect(store.deleteContact(id, true)).toBe('linked-record');
  });
});
