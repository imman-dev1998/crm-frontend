import { DatePipe } from '@angular/common';
import {
  Component,
  computed,
  linkedSignal,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatSort, MatSortHeader, type Sort } from '@angular/material/sort';
import { NavigationEnd, NavigationSkipped, Router } from '@angular/router';
import { Confirmation } from '../../core/confirmation';
import { Feedback } from '../../core/feedback';
import { LocalDateProvider } from '../../core/local-date-provider';
import type { Activity } from '../../domain/crm';
import { activityCategory } from '../../domain/crm-rules';
import { canCloseRecordDraft, openScopedDialog } from '../../shared/record-form';
import { matches } from '../../shared/record-list';
import { sortSalesRows } from '../../shared/sales-record-list';
import { CrmStore } from '../../state/crm-store';
import { injectActivityActions } from './activity-actions';

@Component({
  imports: [DatePipe, MatButton, MatSort, MatSortHeader],
  templateUrl: './activities-page.html',
  styleUrls: [
    '../../shared/record-list.scss',
    '../../shared/sales-record-page.scss',
    './activities-page.scss',
  ],
})
export class ActivitiesPage {
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly scope = inject(DestroyRef);
  private readonly dates = inject(LocalDateProvider);
  private readonly confirmation = inject(Confirmation);
  private readonly feedback = inject(Feedback);
  private readonly search = viewChild<ElementRef<HTMLInputElement>>('search');
  protected readonly store = inject(CrmStore);
  protected readonly actions = injectActivityActions();
  protected readonly query = signal('');
  protected readonly owner = linkedSignal({
    source: this.store.session.id,
    computation: () => 'all',
  });
  protected readonly canClear = computed(
    () => this.query() !== '' || this.status() !== 'All' || this.owner() !== 'all',
  );

  protected clearFilters(search: HTMLInputElement): void {
    this.query.set('');
    this.status.set('All');
    this.owner.set('all');
    search.focus();
  }

  protected readonly status = signal('Pending');
  protected readonly sort = signal<Sort>({ active: 'due', direction: 'asc' });
  protected readonly statuses = [
    'All',
    'Pending',
    'Due',
    'Overdue',
    'Due today',
    'Upcoming',
    'Done',
  ];

  protected readonly rows = computed(() => {
    const data = this.store.data();
    if (!data) return [];
    const status = this.status();
    const owner = this.owner();
    const query = this.query();
    const today = this.dates.today();
    const owners = new Map(data.salespeople.map((person) => [person.id, person.name]));
    const opportunities = new Map(data.opportunities.map((record) => [record.id, record.title]));
    const activities = status === 'Due' ? this.store.due() : data.activities;
    const visible = activities.flatMap((activity) => {
      const category = activityCategory(activity, today);
      const assignee =
        activity.ownerId === null
          ? 'Unassigned'
          : (owners.get(activity.ownerId) ?? 'Outside preview');
      const opportunity = opportunities.get(activity.opportunityId ?? '') ?? '';
      if (
        (owner !== 'all' && owner !== (activity.ownerId ?? '')) ||
        !matches(query, activity.title, activity.type, opportunity, assignee) ||
        (status !== 'All' && status !== 'Due' && status !== activity.status && status !== category)
      )
        return [];
      return [{ activity, category, assignee, opportunity }];
    });
    return sortSalesRows(visible, this.sort(), {
      title: ({ activity }) => activity.title,
      type: ({ activity }) => activity.type,
      due: ({ activity }) => activity.dueDate,
    });
  });

  protected readonly kpis = computed(() => {
    const rows = this.rows();
    return [
      {
        label: 'Pending',
        value: rows.filter(({ activity }) => activity.status === 'Pending').length,
      },
      { label: 'Overdue', value: rows.filter(({ category }) => category === 'Overdue').length },
      { label: 'Due today', value: rows.filter(({ category }) => category === 'Due today').length },
      { label: 'Completed', value: rows.filter(({ category }) => category === 'Done').length },
    ];
  });

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!(event instanceof NavigationEnd || event instanceof NavigationSkipped)) return;
      const info = this.router.currentNavigation()?.extras.info;
      if (info !== 'due-activities' && info !== 'pending-activities') return;
      this.status.set(info === 'due-activities' ? 'Due' : 'Pending');
      this.owner.set('all');
      this.query.set('');
    });
  }

  canLeave() {
    return canCloseRecordDraft(this.dialog);
  }

  protected toggle(activity: Activity) {
    this.actions.toggle(activity);
    if (!this.rows().some((row) => row.activity.id === activity.id)) {
      this.search()?.nativeElement.focus();
    }
  }

  protected async edit(activity: Activity) {
    const ref = await this.actions.edit({ record: activity });
    if (!ref || this.scope.destroyed) return;
    ref
      .afterClosed()
      .pipe(takeUntilDestroyed(this.scope))
      .subscribe(() => {
        if (!this.rows().some(({ activity: rowActivity }) => rowActivity.id === activity.id)) {
          this.search()?.nativeElement.focus();
        }
      });
  }

  protected remove(activity: Activity) {
    this.confirmation
      .confirm({
        title: 'Delete activity?',
        message: `Permanently remove ${activity.title}?`,
        confirmLabel: 'Delete',
      })
      .pipe(takeUntilDestroyed(this.scope))
      .subscribe((confirmed) => {
        if (!confirmed) return;
        if (this.store.deleteActivity(activity.id, true) === 'saved') {
          this.search()?.nativeElement.focus();
          this.feedback.success('Activity deleted.');
        } else {
          this.feedback.error('Unable to delete activity.');
        }
      });
  }

  protected async openOpportunity(id: string) {
    const { OpportunityDetailDialog, opportunityDetailDialogConfig } =
      await import('../pipeline/opportunity-detail-dialog');
    if (this.scope.destroyed) return;
    openScopedDialog(
      this.scope,
      this.dialog.open(OpportunityDetailDialog, { ...opportunityDetailDialogConfig, data: id }),
    );
  }
}
