import { seedCrm } from '../../data-access/fictional-seed';
import { monthlyForecast, reportCsv, salespersonPerformance } from './report-data';

describe('report data', () => {
  it.each(['PHP', 'USD'] as const)('reconciles the rounding boundary in %s (AC-25)', (currency) => {
    const data = seedCrm('2026-01-15', currency);
    const records = data.opportunities.slice(0, 3).map((record, index) => ({
      ...record,
      ownerId: index < 2 ? 'u1' : null,
      valueMinor: 1,
      probability: index < 2 ? 50 : 49,
      expectedCloseDate: '2026-01-31',
    }));
    expect(monthlyForecast(records)).toEqual([['2026-01', 2n]]);
    const rows = salespersonPerformance(data.salespeople, records, undefined);
    expect(rows.find(({ id }) => id === 'u1')?.forecastMinor).toBe(2n);
    expect(rows.find(({ name }) => name === 'Unassigned')?.openCount).toBe(1);
    expect(rows.find(({ name }) => name === 'Unassigned')?.forecastMinor).toBe(0n);
    expect(
      reportCsv(data, records)
        .split('\r\n')
        .slice(1)
        .map((row) => row.split(',')[6]),
    ).toEqual(['"0.01"', '"0.01"', '"0.00"']);
  });

  it('quotes embedded CSV punctuation and neutralizes formula prefixes', () => {
    const data = seedCrm('2026-01-15', 'PHP');
    const record = { ...data.opportunities[0], title: '=Example "Co", Inc.' };
    const [, row] = reportCsv(data, [record]).split('\r\n');
    expect(row.startsWith('"\'=Example ""Co"", Inc.",')).toBe(true);
  });
});
