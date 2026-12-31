import { DatePipe } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  viewChild,
  viewChildren,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { LocalDateProvider } from '../../../core/local-date-provider';
import { STAGES, type Activity } from '../../../domain/crm';
import { activityCategory, isOpenOpportunity, sumAmounts } from '../../../domain/crm-rules';
import { formatAmount } from '../../../domain/money';
import { DashboardChart } from '../../../shared/dashboard-chart';
import { DashboardKpis } from '../../../shared/dashboard-kpis';
import { canCloseRecordDraft, openScopedDialog } from '../../../shared/record-form';
import { CrmStore } from '../../../state/crm-store';
import { injectActivityActions } from '../../activities/activity-actions';

@Component({
  imports: [DatePipe, MatButton, RouterLink, DashboardChart, DashboardKpis],
  templateUrl: './overview-page.html',
  styleUrls: [
    '../../../shared/record-list.scss',
    '../../../shared/sales-record-page.scss',
    '../../../shared/dashboard.scss',
    './overview-page.scss',
  ],
})
export class OverviewPage {
  private readonly scope = inject(DestroyRef);
  private readonly dialog = inject(MatDialog);
  private readonly dates = inject(LocalDateProvider);
  private readonly activityActions = injectActivityActions();
  private readonly viewAll = viewChild('viewAll', { read: ElementRef<HTMLAnchorElement> });
  private readonly pipelineLink = viewChild('pipelineLink', {
    read: ElementRef<HTMLAnchorElement>,
  });
  private readonly opportunityLinks =
    viewChildren<ElementRef<HTMLButtonElement>>('opportunityLink');
  protected readonly store = inject(CrmStore);
  protected readonly amount = formatAmount;

  protected readonly dashboard = computed(() => {
    const data = this.store.data();
    const metrics = this.store.metrics();
    if (!data || !metrics) return null;
    const due = this.store.due();
    const today = this.dates.today();
    const owners = new Map(data.salespeople.map(({ id, name }) => [id, name]));
    const opportunities = new Map(data.opportunities.map(({ id, title }) => [id, title]));
    return {
      currency: data.currency,
      kpis: [
        {
          label: 'Open pipeline',
          value: formatAmount(metrics.openValueMinor, data.currency),
          icon: 'money',
        },
        {
          label: 'Weighted forecast',
          value: formatAmount(metrics.forecastMinor, data.currency),
          icon: 'target',
        },
        { label: 'Open deals', value: metrics.openCount, icon: 'brief' },
        { label: 'Activities due', value: due.length, icon: 'clock' },
      ],
      wonValue: formatAmount(metrics.wonValueMinor, data.currency),
      winRate: metrics.winRate === null ? '—' : `${metrics.winRate}%`,
      stages: STAGES.filter((stage) => stage !== 'Lost').map((stage) => {
        const value = sumAmounts(data.opportunities.filter((record) => record.stage === stage));
        return { label: stage, stage, value, display: formatAmount(value, data.currency) };
      }),
      activities: due.slice(0, 5).map((activity) => ({
        activity,
        related: opportunities.get(activity.opportunityId ?? '') ?? 'General activity',
        category: activityCategory(activity, today),
      })),
      top: data.opportunities
        .filter(isOpenOpportunity)
        .sort((first, second) => second.valueMinor - first.valueMinor)
        .slice(0, 4)
        .map((record) => ({ record, owner: owners.get(record.ownerId ?? '') ?? 'Unassigned' })),
    };
  });

  canLeave() {
    return canCloseRecordDraft(this.dialog);
  }

  protected async edit(activity: Activity) {
    const ref = await this.activityActions.edit({ record: activity });
    if (!ref || this.scope.destroyed) return;
    ref
      .afterClosed()
      .pipe(takeUntilDestroyed(this.scope))
      .subscribe(() => {
        if (!this.dashboard()?.activities.some((row) => row.activity.id === activity.id)) {
          this.viewAll()?.nativeElement.focus();
        }
      });
  }

  protected async openOpportunity(id: string) {
    const { OpportunityDetailDialog, opportunityDetailDialogConfig } =
      await import('../../pipeline/opportunity-detail-dialog');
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
        restoreFocus: false,
      }),
    );
    ref
      .afterClosed()
      .pipe(takeUntilDestroyed(this.scope))
      .subscribe(() => {
        // A stage change can replace or remove the trigger; look up the current button by ID.
        const link = this.opportunityLinks().find(
          ({ nativeElement }) => nativeElement.dataset['opportunityId'] === id,
        )?.nativeElement;
        (link ?? this.pipelineLink()?.nativeElement)?.focus();
      });
  }
}
