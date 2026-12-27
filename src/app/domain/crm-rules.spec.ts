import { seedCrm } from '../data-access/fictional-seed';
import type { Currency } from './crm';
import {
  activityCategory,
  contactHasLinks,
  dueActivities,
  opportunityHasLinks,
  opportunityMetrics,
  pipelineDueCount,
  weightedAmountMinor,
} from './crm-rules';
import { addCalendarDays, isLocalDate, toLocalDate } from './local-date';
import { amountDecimal, formatAmount, MAX_AMOUNT_MINOR, parseAmountMinor } from './money';
import { hasDuplicateEmail, isProbability, textIssue } from './validation';

const day = '2026-01-01';
const seed = seedCrm(day, 'PHP');

describe('decimal amounts (AC-24 and AC-25)', () => {
  it.each([
    ['0.00', 0],
    ['1.2', 120],
    ['999,999,999.99', MAX_AMOUNT_MINOR],
  ])('parses %s to exact minor units', (input, expected) =>
    expect(parseAmountMinor(input)).toBe(expected),
  );

  it.each([
    '-0.01',
    '1,000,000,000.00',
    '1.001',
    '1,00.00',
    '1e3',
    'NaN',
    'Infinity',
    '',
    '1.00\n2',
  ])('rejects invalid decimal input %j', (input) => expect(parseAmountMinor(input)).toBeNull());

  it.each<Currency>(['PHP', 'USD'])(
    'formats %s fixed decimals without floating-point conversion',
    (currency) => {
      expect(formatAmount(0, currency)).toBe(`${currency} 0.00`);
      expect(formatAmount(120, currency)).toBe(`${currency} 1.20`);
      expect(formatAmount(MAX_AMOUNT_MINOR, currency)).toBe(`${currency} 999,999,999.99`);
      expect(formatAmount(9_007_199_254_740_993n, currency)).toBe(
        `${currency} 90,071,992,547,409.93`,
      );
      expect(amountDecimal(9_007_199_254_740_993n)).toBe('90071992547409.93');
    },
  );

  it('rounds each open row half-up before summing and distinguishes zero from closed', () => {
    const base = { ...seed.opportunities[0], valueMinor: 1 };
    const records = [
      { ...base, probability: 50 },
      { ...base, probability: 50 },
      { ...base, probability: 49 },
      seed.opportunities[6],
      seed.opportunities[8],
    ];
    expect(records.map(weightedAmountMinor)).toEqual([1n, 1n, 0n, null, null]);
    expect(opportunityMetrics(records).forecastMinor).toBe(2n);
    expect(opportunityMetrics(records.slice(0, 3)).winRate).toBeNull();
  });

  it('does not cap totals at the per-record maximum or lose integer precision', () => {
    const record = { ...seed.opportunities[0], probability: 100, valueMinor: MAX_AMOUNT_MINOR };
    const records = Array<typeof record>(90_073).fill(record);
    const expected = BigInt(MAX_AMOUNT_MINOR) * 90_073n;
    expect(expected).toBeGreaterThan(BigInt(Number.MAX_SAFE_INTEGER));
    expect(opportunityMetrics(records)).toMatchObject({
      openValueMinor: expected,
      forecastMinor: expected,
    });
  });
});

describe('shared validation and relationships', () => {
  it.each([
    ['name', 'x'.repeat(150), 'x'.repeat(151)],
    [
      'email',
      'a'.repeat(64) + '@' + 'b'.repeat(63) + '.' + 'c'.repeat(63) + '.' + 'd'.repeat(61),
      'a'.repeat(64) + '@' + 'b'.repeat(63) + '.' + 'c'.repeat(63) + '.' + 'd'.repeat(62),
    ],
    ['phone', '+' + '1'.repeat(31), '+' + '1'.repeat(32)],
    ['subject', 'x'.repeat(200), 'x'.repeat(201)],
    ['message', 'x'.repeat(5000), 'x'.repeat(5001)],
  ] as const)(
    'accepts the %s limit and rejects an over-limit value (AC-23)',
    (category, valid, invalid) => {
      expect(textIssue(valid, category, true)).toBeNull();
      expect(textIssue(invalid, category, true)).toBe('too-long');
    },
  );

  it('distinguishes blank optional, invalid format, and required values (VAL-01–03)', () => {
    expect(textIssue('   ', 'email')).toBeNull();
    expect(textIssue('  ', 'name', true)).toBe('required');
    expect(textIssue('bad@example', 'email')).toBe('format');
    expect(textIssue('alice@bad!.example', 'email')).toBe('format');
    expect(textIssue('alice@-bad.example', 'email')).toBe('format');
    expect(textIssue('alice..smith@example.test', 'email')).toBe('format');
    expect(textIssue(' Alice.Smith+tag@foo-bar.example ', 'email')).toBeNull();
    expect(textIssue('+63 (2) 8123-4567 ext. 9', 'phone')).toBeNull();
    expect(textIssue('not a phone', 'phone')).toBe('format');
    expect(
      hasDuplicateEmail({ id: 'new', email: seed.contacts[0].email.toUpperCase() }, seed.contacts),
    ).toBe(true);
    expect(hasDuplicateEmail(seed.contacts[0], seed.contacts)).toBe(false);
    expect([0, 100, -1, 101, 1.5, '50'].map(isProbability)).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
    ]);
  });

  it('blocks deletions for historical communication, completed activity and conversion links (BR-09)', () => {
    const empty = { ...seed, leads: [], opportunities: [], activities: [], communications: [] };
    expect(contactHasLinks({ ...empty, communications: [seed.communications[0]] }, 'c3')).toBe(
      true,
    );
    expect(opportunityHasLinks({ ...empty, activities: [seed.activities[8]] }, 'd3')).toBe(true);
    expect(opportunityHasLinks({ ...empty, communications: [seed.communications[0]] }, 'd3')).toBe(
      true,
    );
    expect(
      opportunityHasLinks(
        {
          ...empty,
          leads: [{ ...seed.leads[0], status: 'Converted', convertedOpportunityId: 'd1' }],
        },
        'd1',
      ),
    ).toBe(true);
    expect(opportunityHasLinks(empty, 'd1')).toBe(false);
  });
});

describe('local calendar and due work (BR-10 and BR-17)', () => {
  it('handles local dates across month/year boundaries and validates calendar dates', () => {
    expect(toLocalDate(new Date(2026, 0, 1, 0, 1))).toBe(day);
    expect(addCalendarDays(day, -1)).toBe('2025-12-31');
    expect(addCalendarDays('2024-02-28', 2)).toBe('2024-03-01');
    expect(isLocalDate('2026-02-29')).toBe(false);
    expect(isLocalDate('2024-02-29')).toBe(true);
  });

  it('classifies pending work and counts only matching linked work for Pipeline', () => {
    expect([0, 1, 3, 8].map((index) => activityCategory(seed.activities[index], day))).toEqual([
      'Overdue',
      'Due today',
      'Upcoming',
      'Done',
    ]);
    const general = { ...seed.activities[0], id: 'general', opportunityId: null };
    const closed = { ...seed.activities[0], id: 'closed', opportunityId: 'd7' };
    const due = dueActivities([...seed.activities, general, closed], day);
    expect(due).toHaveLength(5);
    expect(pipelineDueCount(due, seed.opportunities)).toBe(4);
    expect(pipelineDueCount(due, [seed.opportunities[6]])).toBe(1);
    expect(pipelineDueCount(due, [])).toBe(0);
  });
});
