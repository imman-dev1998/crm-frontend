import type { Sort } from '@angular/material/sort';
import type { CrmData, Lead, Opportunity } from '../domain/crm';
import { initials } from './record-list';

export function salesRecordPeople(data: CrmData, record: Lead | Opportunity) {
  const contact = data.contacts.find(({ id }) => id === record.contactId);
  const owner = data.salespeople.find(({ id }) => id === record.ownerId);
  return {
    contact: contact?.name ?? '',
    company: contact?.company ?? '',
    owner: owner?.name ?? 'Unassigned',
    avatar: owner ? initials(owner.name) : '',
  };
}

export function sortSalesRows<T>(
  rows: T[],
  { active, direction }: Sort,
  keys: Record<string, (row: T) => string | number>,
): T[] {
  const key = keys[active];
  if (!key || !direction) return rows;
  return rows.sort((a, b) => {
    const first = key(a);
    const second = key(b);
    const order =
      typeof first === 'number' && typeof second === 'number'
        ? first - second
        : String(first).localeCompare(String(second));
    return direction === 'asc' ? order : -order;
  });
}
