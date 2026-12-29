import { Component, input } from '@angular/core';

@Component({
  selector: 'app-dashboard-kpis',
  template: `
    <div class="kpis">
      @for (metric of metrics(); track metric.label) {
        <div class="kpi">
          <span class="metric-icon" [attr.data-icon]="metric.icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              @switch (metric.icon) {
                @case ('money') {
                  <rect x="3" y="7" width="18" height="10" rx="1" />
                  <circle cx="12" cy="12" r="2.5" />
                }
                @case ('target') {
                  <circle cx="12" cy="12" r="9" />
                  <circle cx="12" cy="12" r="5" />
                  <circle cx="12" cy="12" r="1" />
                }
                @case ('brief') {
                  <rect x="3" y="7" width="18" height="14" rx="2" />
                  <path d="M8 7V4h8v3M3 13h18" />
                }
                @case ('clock') {
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 6v6l4 2" />
                }
                @case ('check') {
                  <path d="m5 12 4 4L19 6" />
                }
                @case ('report') {
                  <path d="M4 3v17h17M8 16v-5m5 5V6m5 10V9" />
                }
              }
            </svg>
          </span>
          <div>
            <small>{{ metric.label }}</small><strong>{{ metric.value }}</strong>
          </div>
        </div>
      }
    </div>
  `,
  styleUrl: './sales-record-page.scss',
  styles: `
    @media (width > 800px) {
      :host .kpis {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
    }
    .kpi {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .kpi > div {
      min-width: 0;
    }
    svg {
      width: 16px;
      height: 16px;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .metric-icon {
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      border-radius: var(--crm-radius-control);
      background: var(--crm-accent-surface);
      color: var(--crm-accent-hover);
    }
    .metric-icon:is([data-icon='target'], [data-icon='brief']) {
      background: var(--crm-table-header);
      color: var(--crm-heading);
    }
    .metric-icon:is([data-icon='clock'], [data-icon='report']) {
      background: var(--crm-badge-amber-bg);
      color: var(--crm-badge-amber-text);
    }
  `,
})
export class DashboardKpis {
  readonly metrics =
    input.required<readonly { label: string; value: string | number; icon: string }[]>();
}
