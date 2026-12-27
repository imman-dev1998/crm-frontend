import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { vi } from 'vitest';
import { CRM_STORAGE } from '../../data-access/crm-storage';
import { CrmStore } from '../../state/crm-store';
import { SalespersonFormDialog } from './salesperson-form-dialog';

describe('SalespersonFormDialog', () => {
  function setup(edit = false) {
    TestBed.configureTestingModule({
      providers: [{ provide: CRM_STORAGE, useValue: { getItem: () => null, setItem: vi.fn() } }],
    });
    const store = TestBed.inject(CrmStore);
    const records = store.data()!.salespeople;
    const ref = TestBed.inject(MatDialog).open(SalespersonFormDialog, {
      data: edit ? records[0] : null,
    });
    const instance = ref.componentInstance;
    const form = instance['form'];
    return { form, instance, records, store };
  }
  it('accepts the existing email but rejects another record ignoring case', () => {
    const { form, records } = setup(true);
    expect(form.valid).toBe(true);
    form.controls.email.setValue(records[1].email.toUpperCase());
    expect(form.invalid).toBe(true);
  });
  it('rejects punctuation in an email domain before writing', () => {
    const { form, instance, store } = setup(true);
    const before = store.data();
    form.controls.email.setValue('alice@bad!.example');
    instance['save']();
    expect(form.controls.email.getError('message')).toBe('Enter a valid email.');
    expect(store.data()).toBe(before);
  });
  it.each([false, true])('allows only one successful save per dialog (edit: %s)', (edit) => {
    const { form, instance, store } = setup(edit);
    const before = store.data()!;
    form.patchValue({ name: 'Sample Rep', team: 'East', email: 'sample@example.test' });
    instance['save']();
    instance['save']();
    const after = store.data()!;
    expect(after.salespeople.filter((person) => person.name === 'Sample Rep')).toHaveLength(1);
    expect(after.salespeople).toHaveLength(before.salespeople.length + (edit ? 0 : 1));
    expect(after.audit).toHaveLength(before.audit.length + 1);
  });
  it('enforces required fields and trims submissions', () => {
    const { form, instance, store } = setup();
    const before = store.data();
    form.patchValue({ name: '   ', team: '  ' });
    instance['save']();
    expect(store.data()).toBe(before);
    expect(form.controls.name.invalid).toBe(true);
    expect(form.controls.team.invalid).toBe(true);
    form.patchValue({ name: '  Sample  ', team: ' East ', email: 'rep@example.test' });
    instance['save']();
    expect(store.data()!.salespeople.at(-1)).toMatchObject({
      name: 'Sample',
      team: 'East',
      role: 'Sales Representative',
    });
  });
  it('enforces field limits before writing', () => {
    const { form, store, instance } = setup(true);
    const before = store.data();
    const limits = {
      name: 'a'.repeat(150),
      email: 'a'.repeat(64) + '@' + 'b'.repeat(63) + '.' + 'c'.repeat(63) + '.' + 'd'.repeat(61),
    };
    form.patchValue(limits);
    expect(form.valid).toBe(true);
    for (const field of Object.keys(limits) as (keyof typeof limits)[]) {
      const control = form.controls[field];
      control.setValue(field === 'email' ? limits.email + 'd' : '1' + limits[field]);
      expect(control.invalid).toBe(true);
      instance['save']();
      expect(store.data()).toBe(before);
      control.setValue(limits[field]);
    }
    instance['save']();
    expect(store.data()!.salespeople[0]).toMatchObject({
      ...limits,
      id: before!.salespeople[0].id,
    });
  });
});
