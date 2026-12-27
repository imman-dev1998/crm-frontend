import type { Activity, Communication, Contact, Lead, Opportunity, Salesperson } from './crm';
import { isLocalDate } from './local-date';
import { isAmountMinor } from './money';

export const TEXT_LIMITS = {
  name: 150,
  email: 254,
  phone: 32,
  subject: 200,
  message: 5000,
} as const;

type TextCategory = keyof typeof TEXT_LIMITS;
type TextIssue = 'required' | 'too-long' | 'format';
type EmailPolicy = 'submission' | 'stored-v1';

// Dot-atom local part and DNS-style labels; CRM addresses require a dotted domain.
const EMAIL_FORMAT =
  /^(?=.{1,64}@)[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
// Preserve the original v1 reader's acceptance of previously saved addresses.
const STORED_V1_EMAIL_FORMAT = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

function emailIssue(input: string, required: boolean, policy: EmailPolicy): TextIssue | null {
  const value = input.trim();
  if (!value) return required ? 'required' : null;
  if (value.length > TEXT_LIMITS.email) return 'too-long';
  const format = policy === 'stored-v1' ? STORED_V1_EMAIL_FORMAT : EMAIL_FORMAT;
  return format.test(value) ? null : 'format';
}

export function textIssue(
  input: string,
  category: TextCategory,
  required = false,
): TextIssue | null {
  if (category === 'email') return emailIssue(input, required, 'submission');
  const value = input.trim();
  if (!value) return required ? 'required' : null;
  if (value.length > TEXT_LIMITS[category]) return 'too-long';
  if (
    category === 'phone' &&
    !/^\+?[\d().\s-]*\d[\d().\s-]*(?:\s*(?:ext\.?|x|#)\s*\d+)?$/i.test(value)
  ) {
    return 'format';
  }
  return null;
}

export function isProbability(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100;
}

export function hasDuplicateEmail(
  candidate: Pick<Contact, 'id' | 'email'>,
  records: readonly Pick<Contact, 'id' | 'email'>[],
): boolean {
  const email = candidate.email.trim().toLowerCase();
  return (
    !!email &&
    records.some(
      (record) => record.id !== candidate.id && record.email.trim().toLowerCase() === email,
    )
  );
}

export function validContact(contact: Contact, emailPolicy: EmailPolicy = 'submission'): boolean {
  return !(
    textIssue(contact.name, 'name', true) ||
    textIssue(contact.company, 'name', true) ||
    emailIssue(contact.email, false, emailPolicy) ||
    textIssue(contact.phone, 'phone') ||
    textIssue(contact.notes, 'message') ||
    !isLocalDate(contact.createdDate)
  );
}

export function validSalesperson(
  person: Salesperson,
  emailPolicy: EmailPolicy = 'submission',
): boolean {
  return !(
    textIssue(person.name, 'name', true) ||
    emailIssue(person.email, true, emailPolicy) ||
    !person.team.trim()
  );
}

export function validLead(lead: Lead): boolean {
  return (
    validSalesRecord(lead) &&
    (lead.status === 'Converted') === (lead.convertedOpportunityId !== null)
  );
}

export function validOpportunity(opportunity: Opportunity): boolean {
  const { stage, probability, closedDate, lossReason, history } = opportunity;
  if (
    !validSalesRecord(opportunity) ||
    !isProbability(probability) ||
    !isLocalDate(opportunity.expectedCloseDate) ||
    !history.length
  )
    return false;

  switch (stage) {
    case 'Won':
      return probability === 100 && isLocalDate(closedDate) && lossReason === null;
    case 'Lost':
      return (
        probability === 0 &&
        isLocalDate(closedDate) &&
        lossReason !== null &&
        !textIssue(lossReason, 'message', true)
      );
    default:
      return closedDate === null && lossReason === null;
  }
}

function validSalesRecord(record: Lead | Opportunity): boolean {
  return (
    !textIssue(record.title, 'name', true) &&
    !textIssue(record.notes, 'message') &&
    isAmountMinor(record.valueMinor) &&
    isLocalDate(record.createdDate)
  );
}

export function validActivity(activity: Activity): boolean {
  return (
    !textIssue(activity.title, 'name', true) &&
    !textIssue(activity.notes, 'message') &&
    isLocalDate(activity.dueDate) &&
    (activity.status === 'Done'
      ? isLocalDate(activity.completedDate)
      : activity.completedDate === null)
  );
}

export function validCommunication(message: Communication): boolean {
  return (
    !textIssue(message.subject, 'subject', true) &&
    !textIssue(message.body, 'message', true) &&
    isLocalDate(message.date)
  );
}
