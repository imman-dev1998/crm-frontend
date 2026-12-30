import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { vi } from 'vitest';
import { CRM_STORAGE } from '../../data-access/crm-storage';
import { ContactDetailDialog } from './contact-detail-dialog';

it('shows only the selected contact’s related records and statuses', () => {
  TestBed.configureTestingModule({
    providers: [{ provide: CRM_STORAGE, useValue: { getItem: () => null, setItem: vi.fn() } }],
  });
  const dialog = TestBed.inject(MatDialog);
  for (const [id, title, status] of [
    ['c9', 'Oak & Tide inquiry', 'New'],
    ['c13', 'Blueport Works consultation', 'Lost'],
  ]) {
    const ref = dialog.open(ContactDetailDialog, { data: id });
    expect(ref.componentInstance['related']()).toEqual([
      expect.objectContaining({ title, status }),
    ]);
    ref.close();
  }
});
