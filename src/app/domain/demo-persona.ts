import type { CrmData } from './crm';

export const DEMO_PERSONAS = [
  { id: 'manager', name: 'Nina Cruz', initials: 'NC', role: 'Sales manager' },
  { id: 'representative', name: 'Jamie Lee', initials: 'JL', role: 'Sales representative' },
  { id: 'team-lead', name: 'Rina Cruz', initials: 'RC', role: 'Team lead' },
  { id: 'relationship', name: 'Alex Reyes', initials: 'AR', role: 'CRM relationship manager' },
  { id: 'administrator', name: 'Casey Flores', initials: 'CF', role: 'Administrator' },
] as const;

export type DemoPersona = (typeof DEMO_PERSONAS)[number];
export type DemoPersonaId = DemoPersona['id'];
export type GrantablePersonaId = Exclude<DemoPersonaId, 'administrator'>;
export type DemoGrants = Readonly<Record<GrantablePersonaId, boolean>>;

export const DEFAULT_DEMO_GRANTS: DemoGrants = {
  manager: true,
  representative: true,
  'team-lead': true,
  relationship: true,
};

export const DEMO_PERSONA_SCOPES: Readonly<Record<DemoPersonaId, string>> = {
  manager: 'All operational CRM records',
  representative: 'Own sales records and related CRM work',
  'team-lead': 'Enterprise team sales records and related CRM work',
  relationship: 'Jamie’s sales records (read only) and related CRM work',
  administrator: 'Settings and local data controls only',
};

export const REPRESENTATIVE_OWNER_ID = 'u1';
export const DEMO_TEAM = 'Enterprise';

export function demoPersona(value: unknown): DemoPersona | undefined {
  return DEMO_PERSONAS.find(({ id }) => id === value);
}

export function scopeCrmData(
  data: CrmData,
  persona: DemoPersonaId | null,
  createdContacts: ReadonlySet<string>,
): CrmData {
  if (!persona) return data;

  const manager = persona === 'manager';
  const administrator = persona === 'administrator';
  const salespeople = data.salespeople.filter(({ id, team }) => {
    if (persona === 'team-lead') return team === DEMO_TEAM;
    if (persona === 'representative') return id === REPRESENTATIVE_OWNER_ID;
    return !administrator;
  });
  const assignmentIds = new Set(salespeople.map(({ id }) => id));
  const inAssignmentScope = (ownerId: string | null) =>
    ownerId !== null && assignmentIds.has(ownerId);
  const visibleSale = ({ ownerId }: { ownerId: string | null }) =>
    manager ||
    (inAssignmentScope(ownerId) &&
      (persona !== 'relationship' || ownerId === REPRESENTATIVE_OWNER_ID));
  const leads = data.leads.filter(visibleSale);
  const opportunities = data.opportunities.filter(visibleSale);
  const relatedContacts = new Set([...leads, ...opportunities].map(({ contactId }) => contactId));
  const contacts = data.contacts.filter(
    ({ id }) => !administrator && (manager || relatedContacts.has(id) || createdContacts.has(id)),
  );
  const opportunityIds = new Set(opportunities.map(({ id }) => id));
  const contactIds = new Set(contacts.map(({ id }) => id));
  const usesOwnOrTeamAssignments = persona === 'representative' || persona === 'team-lead';
  const activities = data.activities.filter(
    ({ opportunityId, ownerId }) =>
      manager ||
      (opportunityId !== null
        ? opportunityIds.has(opportunityId)
        : usesOwnOrTeamAssignments && inAssignmentScope(ownerId)),
  );
  const communications = data.communications.filter((record) => {
    if (manager) return true;
    if (record.opportunityId !== null) return opportunityIds.has(record.opportunityId);
    if (record.contactId !== null) return contactIds.has(record.contactId);
    return (
      usesOwnOrTeamAssignments && record.type === 'Handoff' && inAssignmentScope(record.ownerId)
    );
  });

  return {
    ...data,
    salespeople,
    leads,
    opportunities,
    contacts,
    activities,
    communications,
    audit: administrator ? data.audit : [],
    assistant: { mode: 'ai', messages: [] },
  };
}
