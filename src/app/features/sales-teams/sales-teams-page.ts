import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import type { Salesperson } from '../../domain/crm';
import { CrmStore } from '../../state/crm-store';
import { initials, matches } from '../../shared/record-list';
import { canCloseRecordDraft, recordDialog } from '../../shared/record-form';
import { SalespersonFormDialog } from './salesperson-form-dialog';
import { opportunityMetrics } from '../../domain/crm-rules';
import { formatAmount } from '../../domain/money';
import type { PipelineEntry } from '../pipeline/pipeline-navigation';

@Component({
  imports: [MatButton, RouterLink],
  selector: 'app-sales-teams-page',
  styleUrls: ['../../shared/record-list.scss', './sales-teams-page.scss'],
  templateUrl: './sales-teams-page.html',
})
export class SalesTeamsPage {
  protected readonly store = inject(CrmStore);
  private readonly dialog = inject(MatDialog);
  protected readonly query = signal('');
  protected readonly canClear = computed(() => this.query() !== '');

  protected clearSearch(search: HTMLInputElement): void {
    this.query.set('');
    search.focus();
  }

  private readonly search = viewChild.required<ElementRef<HTMLInputElement>>('search');
  private readonly destroyRef = inject(DestroyRef);
  canLeave() {
    return canCloseRecordDraft(this.dialog);
  }
  protected edit(record: Salesperson | null = null) {
    const ref = this.dialog.open(SalespersonFormDialog, {
      ...recordDialog,
      autoFocus: 'input',
      data: record,
    });
    if (record) {
      ref
        .afterClosed()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
          if (!this.results().some(({ person }) => person.id === record.id)) {
            this.search().nativeElement.focus();
          }
        });
    }
  }
  protected readonly cards = computed(() => {
    const data = this.store.data();
    if (!data) return [];
    const pipelineOwners = new Set(this.store.salesOwners().map(({ id }) => id));
    return data.salespeople.map((person) => {
      const metrics = opportunityMetrics(data.opportunities.filter((o) => o.ownerId === person.id));
      return {
        person,
        avatar: initials(person.name),
        count: metrics.openCount,
        value: formatAmount(metrics.openValueMinor, data.currency),
        canOpenPipeline: pipelineOwners.has(person.id),
        pipelineEntry: { kind: 'owner', ownerId: person.id } satisfies PipelineEntry,
      };
    });
  });
  protected readonly results = computed(() =>
    this.cards().filter(({ person: p }) => matches(this.query(), p.name, p.email, p.team, p.role)),
  );
}
