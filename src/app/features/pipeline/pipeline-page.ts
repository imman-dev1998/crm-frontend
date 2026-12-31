import {
  CdkDrag,
  CdkDragHandle,
  CdkDropList,
  CdkDropListGroup,
  type CdkDragDrop,
} from '@angular/cdk/drag-drop';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  linkedSignal,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatSort, MatSortHeader, type Sort } from '@angular/material/sort';
import { NavigationEnd, Router } from '@angular/router';
import type { Observable } from 'rxjs';
import { LocalDateProvider } from '../../core/local-date-provider';
import {
  DEFAULT_PREFERENCES,
  STAGES,
  type Activity,
  type Opportunity,
  type PipelineView,
  type Stage,
} from '../../domain/crm';
import {
  activityCategory,
  isOpenOpportunity,
  opportunityMetrics,
  pipelineDueCount,
  sumAmounts,
} from '../../domain/crm-rules';
import { formatAmount } from '../../domain/money';
import { canCloseRecordDraft, openScopedDialog } from '../../shared/record-form';
import { DashboardKpis } from '../../shared/dashboard-kpis';
import { matches } from '../../shared/record-list';
import { salesRecordPeople, sortSalesRows } from '../../shared/sales-record-list';
import { CrmStore } from '../../state/crm-store';
import { injectOpportunityMove } from './opportunity-actions';
import { isPipelineEntry } from './pipeline-navigation';

@Component({
  imports: [
    CdkDrag,
    CdkDragHandle,
    CdkDropList,
    CdkDropListGroup,
    DatePipe,
    NgTemplateOutlet,
    MatButton,
    MatSort,
    MatSortHeader,
    DashboardKpis,
  ],
  templateUrl: './pipeline-page.html',
  styleUrls: [
    '../../shared/record-list.scss',
    '../../shared/sales-record-page.scss',
    './pipeline-page.scss',
  ],
})
export class PipelinePage {
  protected readonly store = inject(CrmStore);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly scope = inject(DestroyRef);
  private readonly dates = inject(LocalDateProvider);
  private readonly router = inject(Router);
  private readonly search = viewChild<ElementRef<HTMLInputElement>>('search');
  private readonly recordLinks = viewChildren<ElementRef<HTMLButtonElement>>('recordLink');
  private readonly move = injectOpportunityMove();

  protected readonly stages = STAGES;
  protected readonly query = signal('');
  protected readonly stage = signal('all');
  protected readonly owner = linkedSignal({
    source: this.store.session.id,
    computation: () => 'all',
  });
  protected readonly canClear = computed(
    () => this.query() !== '' || this.stage() !== 'all' || this.owner() !== 'all',
  );

  protected clearFilters(search: HTMLInputElement): void {
    this.query.set('');
    this.stage.set('all');
    this.owner.set('all');
    search.focus();
  }

  protected readonly view = signal<PipelineView>(
    this.store.preferences()?.pipelineView ?? DEFAULT_PREFERENCES.pipelineView,
  );
  protected readonly sort = signal<Sort>({ active: '', direction: '' });

  protected readonly rows = computed(() => {
    const data = this.store.data();
    if (!data) return [];
    const query = this.query();
    const stage = this.stage();
    const owner = this.owner();
    const today = this.dates.today();
    const pending = new Map<string, Activity>();
    for (const activity of data.activities) {
      if (activity.status !== 'Pending' || !activity.opportunityId) continue;
      const current = pending.get(activity.opportunityId);
      if (!current || activity.dueDate < current.dueDate)
        pending.set(activity.opportunityId, activity);
    }
    return data.opportunities.flatMap((record) => {
      const open = isOpenOpportunity(record);
      if (
        (stage === 'open' && !open) ||
        (stage !== 'all' && stage !== 'open' && stage !== record.stage) ||
        (owner !== 'all' && owner !== (record.ownerId ?? ''))
      )
        return [];
      const people = salesRecordPeople(data, record);
      if (
        !matches(
          query,
          record.title,
          people.company,
          people.contact,
          people.owner,
          record.stage,
          record.priority,
        )
      )
        return [];
      const next = pending.get(record.id);
      return [
        {
          record,
          ...people,
          amount: formatAmount(record.valueMinor, data.currency),
          overdue: open && record.expectedCloseDate < today,
          next: next
            ? { title: next.title, date: next.dueDate, category: activityCategory(next, today) }
            : null,
        },
      ];
    });
  });

  protected readonly sorted = computed(() =>
    sortSalesRows([...this.rows()], this.sort(), {
      title: ({ record }) => record.title,
      stage: ({ record }) => STAGES.indexOf(record.stage),
      value: ({ record }) => record.valueMinor,
      probability: ({ record }) => record.probability,
      owner: ({ owner }) => owner,
      close: ({ record }) => record.expectedCloseDate,
      priority: ({ record }) => record.priority,
    }),
  );

  protected readonly lanes = computed(() => {
    const currency = this.store.currency();
    if (!currency) return [];
    const filter = this.stage();
    return STAGES.filter(
      (stage) =>
        filter === 'all' || filter === stage || (filter === 'open' && isOpenOpportunity({ stage })),
    ).map((stage) => {
      const rows = this.rows().filter(({ record }) => record.stage === stage);
      return {
        stage,
        rows,
        amount: formatAmount(sumAmounts(rows.map(({ record }) => record)), currency),
      };
    });
  });

  protected readonly kpis = computed(() => {
    const currency = this.store.currency();
    if (!currency) return [];
    const opportunities = this.rows().map(({ record }) => record);
    const metrics = opportunityMetrics(opportunities);
    return [
      {
        label: 'Open pipeline value',
        icon: 'money',
        value: formatAmount(metrics.openValueMinor, currency),
        description: 'Expected value of open deals',
      },
      {
        label: 'Weighted forecast',
        icon: 'target',
        value: formatAmount(metrics.forecastMinor, currency),
        description: 'Expected value × probability',
      },
      {
        label: 'Open opportunities',
        icon: 'brief',
        value: metrics.openCount,
        description: 'New, Qualified and Proposal',
      },
      {
        label: 'Activities due',
        icon: 'clock',
        value: pipelineDueCount(this.store.due(), opportunities),
        description: 'Due today or overdue',
      },
    ];
  });

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      const entry = this.router.currentNavigation()?.extras.info;
      if (!isPipelineEntry(entry)) return;
      if (entry.kind === 'owner') {
        this.owner.set(entry.ownerId);
        this.stage.set('open');
      } else {
        this.details(entry.opportunityId, null);
      }
    });
  }

  canLeave() {
    return canCloseRecordDraft(this.dialog);
  }

  protected async edit(record?: Opportunity, stage?: Stage) {
    const persona = this.store.session.id();
    const { SalesRecordActions } = await import('../sales-records/sales-record-actions');
    if (
      this.scope.destroyed ||
      persona !== this.store.session.id() ||
      !this.store.session.canEditSales() ||
      (record && !this.store.data()?.opportunities.some(({ id }) => id === record.id))
    )
      return;
    const ref = openScopedDialog(
      this.scope,
      this.injector.get(SalesRecordActions).open({ kind: 'opportunity', record, stage }),
    );
    if (record) this.restoreRecordFocus(ref.afterClosed(), record.id);
  }

  protected async details(id: string, trigger: HTMLButtonElement | null) {
    const { OpportunityDetailDialog, opportunityDetailDialogConfig } =
      await import('./opportunity-detail-dialog');
    if (
      this.scope.destroyed ||
      !this.store.data()?.opportunities.some((record) => record.id === id)
    )
      return;
    const ref = openScopedDialog(
      this.scope,
      this.dialog.open(OpportunityDetailDialog, {
        ...opportunityDetailDialogConfig,
        data: id,
        restoreFocus: trigger !== null,
      }),
    );
    this.restoreRecordFocus(ref.afterClosed(), id, trigger);
  }

  private restoreRecordFocus(
    closed: Observable<unknown>,
    id: string,
    trigger?: HTMLButtonElement | null,
  ) {
    closed.pipe(takeUntilDestroyed(this.scope)).subscribe(() => {
      if (!this.rows().some(({ record }) => record.id === id)) {
        this.search()?.nativeElement.focus();
      } else if (trigger === null || (trigger && !trigger.isConnected)) {
        // Conversion has no opener; a board move replaces the opener in its destination lane.
        const recordLink = this.recordLinks().find(
          ({ nativeElement }) => nativeElement.dataset['opportunityId'] === id,
        )?.nativeElement;
        (recordLink ?? this.search()?.nativeElement)?.focus();
      }
    });
  }

  protected drop(event: CdkDragDrop<Stage, Stage, Opportunity>) {
    if (event.isPointerOverContainer && event.container !== event.previousContainer) {
      this.move(event.item.data, event.container.data);
    }
  }
}
