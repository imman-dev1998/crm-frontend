import {
  Component,
  computed,
  inject,
  signal,
  DestroyRef,
  ElementRef,
  viewChild,
} from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import type { Contact } from '../../domain/crm';
import { CrmStore } from '../../state/crm-store';
import { initials, matches } from '../../shared/record-list';
import { canCloseRecordDraft, recordDialog } from '../../shared/record-form';
import { ContactFormDialog } from './contact-form-dialog';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSort, MatSortHeader, type Sort } from '@angular/material/sort';
import { Confirmation } from '../../core/confirmation';
import { Feedback } from '../../core/feedback';
import { ContactDetailDialog } from './contact-detail-dialog';

@Component({
  imports: [MatButton, MatSort, MatSortHeader],
  selector: 'app-contacts-page',
  styleUrls: ['../../shared/record-list.scss', './contacts-page.scss'],
  templateUrl: './contacts-page.html',
})
export class ContactsPage {
  protected readonly store = inject(CrmStore);
  private readonly dialog = inject(MatDialog);
  protected readonly query = signal('');
  protected readonly canClear = computed(() => this.query() !== '');

  protected clearSearch(search: HTMLInputElement): void {
    this.query.set('');
    search.focus();
  }

  private readonly search = viewChild.required<ElementRef<HTMLInputElement>>('search');
  private readonly confirmation = inject(Confirmation);
  private readonly feedback = inject(Feedback);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly sort = signal<Sort>({ active: '', direction: '' });
  protected readonly rows = computed(() => {
    const data = this.store.data();
    if (!data) return [];
    const counts = new Map<string, number>();
    for (const { contactId } of data.opportunities)
      counts.set(contactId, (counts.get(contactId) ?? 0) + 1);
    const query = this.query();
    const contacts = data.contacts.filter((c) =>
      matches(query, c.name, c.company, c.email, c.phone, c.industry),
    );
    const { active, direction } = this.sort();
    if (direction && (active === 'name' || active === 'email' || active === 'industry')) {
      contacts.sort((a, b) => a[active].localeCompare(b[active]) * (direction === 'asc' ? 1 : -1));
    }
    return contacts.map((contact) => ({
      contact,
      avatar: initials(contact.name),
      count: counts.get(contact.id) ?? 0,
    }));
  });
  canLeave() {
    return canCloseRecordDraft(this.dialog);
  }
  protected edit(record: Contact | null = null) {
    const ref = this.dialog.open(ContactFormDialog, {
      ...recordDialog,
      autoFocus: 'input',
      data: record,
    });
    if (record) {
      ref
        .afterClosed()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.focusSearchIfHidden(record.id));
    }
  }
  protected details(id: string) {
    const ref = this.dialog.open(ContactDetailDialog, { ...recordDialog, data: id });
    // The detail stays open during a cancelled history navigation.
    const unregister = this.destroyRef.onDestroy(() => ref.close());
    ref.afterClosed().subscribe(unregister);
    ref
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.focusSearchIfHidden(id));
  }
  private focusSearchIfHidden(id: string) {
    if (!this.rows().some(({ contact }) => contact.id === id)) {
      this.search().nativeElement.focus();
    }
  }
  protected remove(contact: Contact) {
    const result = this.store.deleteContact(contact.id, false);
    if (result !== 'confirmation-required') {
      this.feedback.error(
        'Cannot delete a contact linked to a lead, opportunity or communication.',
        { avoidWorkspaceOverlap: true, restoreFocusTo: this.search().nativeElement },
      );
      return;
    }
    this.confirmation
      .confirm({
        title: 'Delete contact?',
        message: 'Delete ' + contact.name + ' from Contacts?',
        confirmLabel: 'Delete',
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmed) => {
        if (!confirmed) return;
        if (this.store.deleteContact(contact.id, true) === 'saved') {
          this.search().nativeElement.focus();
          this.feedback.success('Contact deleted.');
        } else {
          this.feedback.error('This contact can no longer be deleted.', {
            avoidWorkspaceOverlap: true,
            restoreFocusTo: this.search().nativeElement,
          });
        }
      });
  }
}
