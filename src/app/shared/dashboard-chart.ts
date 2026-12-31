import { Component, computed, input } from '@angular/core';
import type { Stage } from '../domain/crm';

export interface ChartBar {
  readonly label: string;
  readonly value: number | bigint;
  readonly display: string | number;
  readonly stage?: Stage;
}

@Component({
  selector: 'app-dashboard-chart',
  template: `
    <ul class="chart">
      @for (bar of rows(); track bar.label) {
        <li>
          <span>{{ bar.label }}</span>
          <span class="track" aria-hidden="true">
            <span class="bar" [attr.data-stage]="bar.stage" [style.width.%]="bar.width"></span>
          </span>
          <strong>{{ bar.display }}</strong>
        </li>
      } @empty {
        <li class="muted">No matching records.</li>
      }
    </ul>
  `,
  styles: `
    .chart {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 10px;
    }
    li {
      display: grid;
      grid-template-columns: minmax(65px, 90px) minmax(16px, 1fr) auto;
      align-items: center;
      gap: 8px;
    }
    strong {
      text-align: end;
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }
    .track,
    .bar {
      display: block;
      height: 12px;
      border-radius: 2px;
    }
    .track {
      background: var(--crm-chart-track);
    }
    .bar {
      background: var(--crm-accent);
    }
    .bar[data-stage='New'] {
      background: var(--crm-stage-new);
    }
    .bar[data-stage='Qualified'] {
      background: var(--crm-stage-qualified);
    }
    .bar[data-stage='Proposal'] {
      background: var(--crm-stage-proposal);
    }
    .bar[data-stage='Won'] {
      background: var(--crm-stage-won);
    }
    .bar[data-stage='Lost'] {
      background: var(--crm-stage-lost);
    }
    @media (forced-colors: active) {
      .track {
        outline: 1px solid CanvasText;
      }
      .bar {
        forced-color-adjust: none;
        background: Highlight !important;
      }
    }
  `,
})
export class DashboardChart {
  readonly bars = input.required<readonly ChartBar[]>();
  protected readonly rows = computed(() => {
    // Only the visual proportions are approximate; labels retain exact amounts.
    const bars = this.bars();
    const maximum = bars.reduce((max, bar) => Math.max(max, Number(bar.value)), 1);
    return bars.map((bar) => ({ ...bar, width: (Number(bar.value) / maximum) * 100 }));
  });
}
