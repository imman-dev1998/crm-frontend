import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { vi } from 'vitest';
import { CRM_STORAGE } from '../../data-access/crm-storage';
import { CrmStore } from '../../state/crm-store';
import { ContactFormDialog } from './contact-form-dialog';

describe('ContactFormDialog', () => {
  function setup(edit = false) {
    TestBed.configureTestingModule({
      providers: [{ provide: CRM_STORAGE, useValue: { getItem: () => null, setItem: vi.fn() } }],
    });
    const store = TestBed.inject(CrmStore);
    const records = store.data()!.contacts;
    const ref = TestBed.inject(MatDialog).open(ContactFormDialog, {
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
    form.patchValue({ name: 'Sample Person', company: 'Sample Company', email: '' });
    instance['save']();
    instance['save']();
    const after = store.data()!;
    expect(after.contacts.filter((contact) => contact.name === 'Sample Person')).toHaveLength(1);
    expect(after.contacts).toHaveLength(before.contacts.length + (edit ? 0 : 1));
    expect(after.audit).toHaveLength(before.audit.length + 1);
  });
  it('enforces required fields and trims submissions', () => {
    const { form, instance, store } = setup();
    const before = store.data();
    form.patchValue({ name: '   ', company: '   ' });
    instance['save']();
    expect(store.data()).toBe(before);
    expect(form.controls.name.invalid).toBe(true);
    expect(form.controls.company.invalid).toBe(true);
    form.patchValue({ name: '  Sample  ', company: ' Firm ', phone: '+33 (1) 23-45-67' });
    instance['save']();
    expect(store.data()!.contacts.at(-1)).toMatchObject({
      name: 'Sample',
      company: 'Firm',
      email: '',
    });
  });
  it('enforces field limits before writing', () => {
    const { form, store, instance } = setup(true);
    const before = store.data();
    const limits = {
      name: 'a'.repeat(150),
      email: 'a'.repeat(64) + '@' + 'b'.repeat(63) + '.' + 'c'.repeat(63) + '.' + 'd'.repeat(61),
      company: 'b'.repeat(150),
      phone: '1'.repeat(32),
      notes: 'n'.repeat(5000),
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
    expect(store.data()!.contacts[0]).toMatchObject({
      ...limits,
      id: before!.contacts[0].id,
      createdDate: before!.contacts[0].createdDate,
    });
  });
});
