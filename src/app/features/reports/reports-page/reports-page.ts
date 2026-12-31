import { Component, computed, inject, linkedSignal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { Feedback } from '../../../core/feedback';
import { STAGES } from '../../../domain/crm';
import { opportunityMetrics } from '../../../domain/crm-rules';
import { formatAmount } from '../../../domain/money';
import { DashboardChart } from '../../../shared/dashboard-chart';
import { DashboardKpis } from '../../../shared/dashboard-kpis';
import { initials } from '../../../shared/record-list';
import { CrmStore } from '../../../state/crm-store';
import { monthlyForecast, reportCsv, salespersonPerformance } from '../report-data';

const shortMonth = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  timeZone: 'UTC',
});

@Component({
  imports: [MatButton, DashboardChart, DashboardKpis],
  templateUrl: './reports-page.html',
  styleUrls: [
    '../../../shared/record-list.scss',
    '../../../shared/sales-record-page.scss',
    '../../../shared/dashboard.scss',
    './reports-page.scss',
  ],
})
export class ReportsPage {
  private readonly feedback = inject(Feedback);
  protected readonly store = inject(CrmStore);
  protected readonly owner = linkedSignal({
    source: this.store.session.id,
    computation: () => 'all',
  });
  protected readonly amount = formatAmount;
  protected readonly initials = initials;

  private readonly ownerId = computed(() => {
    const filter = this.owner();
    if (filter === 'all') return undefined;
    return filter === '' ? null : filter.slice('owner:'.length);
  });

  // Drive both the visible report and CSV from one selection so owner filters cannot diverge.
  protected readonly selection = computed(() => {
    const owner = this.ownerId();
    const records = this.store.data()?.opportunities ?? [];
    return owner === undefined ? records : records.filter(({ ownerId }) => ownerId === owner);
  });

  protected readonly report = computed(() => {
    const data = this.store.data();
    if (!data) return null;
    const records = this.selection();
    const metrics = opportunityMetrics(records);
    return {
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
        {
          label: 'Won value',
          value: formatAmount(metrics.wonValueMinor, data.currency),
          icon: 'check',
        },
        {
          label: 'Win rate',
          value: metrics.winRate === null ? '—' : `${metrics.winRate}%`,
          icon: 'report',
        },
      ],
      months: monthlyForecast(records).map(([month, value]) => ({
        label: `${shortMonth.format(new Date(`${month}-01T00:00:00Z`))} ${month.slice(0, 4)}`,
        value,
        display: formatAmount(value, data.currency),
      })),
      outcomes: STAGES.map((stage) => {
        const count = records.filter((record) => record.stage === stage).length;
        return { label: stage, stage, value: count, display: count };
      }),
      performance: salespersonPerformance(this.store.salesOwners(), records, this.ownerId()).filter(
        ({ id }) => id !== '' || !this.store.session.restrictedCrm(),
      ),
    };
  });

  protected clearFilters(ownerFilter: HTMLSelectElement): void {
    this.owner.set('all');
    ownerFilter.focus();
  }

  protected exportCsv() {
    const data = this.store.data();
    if (!data) return;
    const blob = new Blob([reportCsv(data, this.selection())], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'relay-crm-report.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
    this.feedback.success('Export prepared.');
  }
}
