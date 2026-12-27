import type { Currency } from './crm';

export const MAX_AMOUNT_MINOR = 99_999_999_999;

export function isAmountMinor(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= MAX_AMOUNT_MINOR
  );
}

/** Parse nonnegative decimal text with optional thousands grouping; never round input. */
export function parseAmountMinor(input: string): number | null {
  const amount = input.trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(amount)) return null;
  const [whole, fraction = ''] = amount.replaceAll(',', '').split('.');
  const minor = Number(whole + fraction.padEnd(2, '0'));
  return isAmountMinor(minor) ? minor : null;
}

/** Exact decimal for exports, with no currency symbol or grouping. */
export function amountDecimal(value: number | bigint): string {
  const minor = BigInt(value);
  return `${minor / 100n}.${String(minor % 100n).padStart(2, '0')}`;
}

/** Display with the dataset code, not an ambiguous symbol. */
export function formatAmount(value: number | bigint, currency: Currency): string {
  const [whole, fraction] = amountDecimal(value).split('.');
  return `${currency} ${BigInt(whole).toLocaleString('en-US')}.${fraction}`;
}
