import type { CrmData, Opportunity } from '../../domain/crm';
import { opportunityMetrics, weightedAmountMinor } from '../../domain/crm-rules';
import { amountDecimal } from '../../domain/money';

/** Group the same rounded open-opportunity weights used by the Pipeline, by expected closing month. */
export function monthlyForecast(opportunities: readonly Opportunity[]) {
  const months = new Map<string, bigint>();
  for (const record of opportunities) {
    const weight = weightedAmountMinor(record);
    if (weight === null) continue;
    const month = record.expectedCloseDate.slice(0, 7);
    months.set(month, (months.get(month) ?? 0n) + weight);
  }
  return [...months].sort(([first], [second]) => first.localeCompare(second));
}

/** Expects the selected opportunities; owner is undefined for all or null for Unassigned. */
export function salespersonPerformance(
  salespeople: CrmData['salespeople'],
  opportunities: readonly Opportunity[],
  owner: string | null | undefined,
) {
  const rows = salespeople
    .filter(({ id }) => owner === undefined || owner === id)
    .map(({ id, name, team }) => ({
      id,
      name,
      team,
      ...opportunityMetrics(opportunities.filter(({ ownerId }) => ownerId === id)),
    }));

  if (owner == null) {
    rows.push({
      id: '',
      name: 'Unassigned',
      team: '—',
      ...opportunityMetrics(opportunities.filter(({ ownerId }) => ownerId === null)),
    });
  }
  return rows;
}

function csvCell(value: string | number): string {
  const text = String(value);
  // Match the prototype's spreadsheet formula protection and CSV quoting.
  const safeText = /^[=+@\t\r-]/.test(text) ? "'" + text : text;
  return '"' + safeText.replaceAll('"', '""') + '"';
}

/** Export the selected rows with blank closed weights but explicit zero open weights. */
export function reportCsv(data: CrmData, opportunities: readonly Opportunity[]): string {
  const contacts = new Map(data.contacts.map(({ id, company }) => [id, company]));
  const owners = new Map(data.salespeople.map(({ id, name }) => [id, name]));
  const rows = [
    [
      'Opportunity',
      'Company',
      'Owner',
      'Stage',
      `Value ${data.currency}`,
      'Probability',
      `Weighted ${data.currency}`,
      'Close date',
    ],
    ...opportunities.map((record) => {
      const weight = weightedAmountMinor(record);
      return [
        record.title,
        contacts.get(record.contactId) ?? '',
        owners.get(record.ownerId ?? '') ?? 'Unassigned',
        record.stage,
        amountDecimal(record.valueMinor),
        record.probability,
        weight === null ? '' : amountDecimal(weight),
        record.expectedCloseDate,
      ];
    }),
  ];
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
}
