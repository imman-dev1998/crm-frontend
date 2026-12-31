import type {
  Activity,
  ActivityType,
  Communication,
  Contact,
  CrmData,
  Currency,
  Lead,
  LeadStatus,
  LocalDate,
  Opportunity,
  Priority,
  Salesperson,
  SalesRole,
  Source,
  Stage,
} from '../domain/crm';
import { DEFAULT_PREFERENCES } from '../domain/crm';
import { DEFAULT_DEMO_GRANTS } from '../domain/demo-persona';
import { addCalendarDays } from '../domain/local-date';

const PEOPLE = [
  ['u1', 'Jamie Lee', 'Commercial', 'Sales Manager'],
  ['u2', 'Morgan Kim', 'Commercial', 'Sales Representative'],
  ['u3', 'Alex Lim', 'Enterprise', 'Sales Representative'],
  ['u4', 'Drew Grant', 'Enterprise', 'Sales Representative'],
] as const satisfies readonly (readonly [string, string, string, SalesRole])[];

const CONTACTS = [
  ['c1', 'Harbor Studio', 'Evelyn Wu', 'Design services'],
  ['c2', 'Crestline Media', 'Theo Reed', 'Media'],
  ['c3', 'Northline Group', 'Jordan Park', 'Logistics'],
  ['c4', 'Everhill Systems', 'Riley Vega', 'Technology'],
  ['c5', 'Pineworks', 'Sam Chen', 'Manufacturing'],
  ['c6', 'Summit Retail', 'Kara Holt', 'Retail'],
  ['c7', 'Atlas Supply', 'Devon Gray', 'Distribution'],
  ['c8', 'Rivermere Co.', 'Kai Moss', 'Professional services'],
  ['c9', 'Oak & Tide', 'Maya Bell', 'Hospitality'],
  ['c10', 'Bright Peak Labs', 'Isa Knox', 'Technology'],
  ['c11', 'Willow Partners', 'Nina Patel', 'Consulting'],
  ['c12', 'Lumen Foods', 'Evan Cole', 'Food services'],
  ['c13', 'Blueport Works', 'Avery Young', 'Engineering'],
] as const;

const OPPORTUNITIES: readonly (readonly [
  id: string,
  title: string,
  contact: string,
  stage: Stage,
  valueMinor: number,
  probability: number,
  owner: string,
  closeOffset: number,
  priority: Priority,
])[] = [
  ['d1', 'Harbor Studio renewal', 'c1', 'New', 1_800_000, 15, 'u1', 5, 'High'],
  ['d2', 'Crestline Media rollout', 'c2', 'New', 1_460_000, 15, 'u2', 12, 'Medium'],
  ['d3', 'Northline Group expansion', 'c3', 'Qualified', 2_600_000, 55, 'u2', 8, 'High'],
  ['d4', 'Everhill Systems integration', 'c4', 'Qualified', 2_080_000, 45, 'u3', 15, 'Medium'],
  ['d5', 'Pineworks service agreement', 'c5', 'Proposal', 1_750_000, 80, 'u3', 4, 'High'],
  ['d6', 'Summit Retail pilot', 'c6', 'Proposal', 1_450_000, 70, 'u4', 18, 'Medium'],
  ['d7', 'Atlas Supply partnership', 'c7', 'Won', 3_200_000, 100, 'u4', -4, 'High'],
  ['d8', 'Rivermere onboarding', 'c8', 'Won', 1_700_000, 100, 'u1', -2, 'Medium'],
  ['d9', 'Blueport Works consultation', 'c13', 'Lost', 1_250_000, 0, 'u2', -5, 'Low'],
];

const LEADS: readonly (readonly [
  id: string,
  title: string,
  contact: string,
  source: Source,
  owner: string,
  status: LeadStatus,
  priority: Priority,
  valueMinor: number,
])[] = [
  ['l1', 'Oak & Tide inquiry', 'c9', 'Website', 'u1', 'New', 'High', 1_600_000],
  ['l2', 'Bright Peak discovery', 'c10', 'Email', 'u3', 'Contacted', 'High', 2_800_000],
  ['l3', 'Willow Partners referral', 'c11', 'Referral', 'u2', 'Qualified', 'Medium', 1_950_000],
  ['l4', 'Lumen Foods inquiry', 'c12', 'Chat', 'u4', 'New', 'Medium', 1_200_000],
];

const ACTIVITIES: readonly (readonly [
  id: string,
  title: string,
  type: ActivityType,
  opportunity: string,
  owner: string,
  dueOffset: number,
  status: Activity['status'],
])[] = [
  ['a1', 'Call overdue', 'Call', 'd1', 'u1', -2, 'Pending'],
  ['a2', 'Discovery call', 'Call', 'd3', 'u2', 0, 'Pending'],
  ['a3', 'Proposal follow-up', 'Email', 'd5', 'u3', 0, 'Pending'],
  ['a4', 'Send introduction', 'Email', 'd2', 'u2', 2, 'Pending'],
  ['a5', 'Qualify requirements', 'Meeting', 'd4', 'u3', 3, 'Pending'],
  ['a6', 'Review proposal', 'Meeting', 'd6', 'u4', 4, 'Pending'],
  ['a7', 'Kickoff meeting', 'Meeting', 'd7', 'u4', 1, 'Pending'],
  ['a8', 'Onboarding call', 'Call', 'd8', 'u1', 2, 'Pending'],
  ['a9', 'Initial contact', 'Call', 'd3', 'u2', -5, 'Done'],
];

export function seedCrm(today: LocalDate, currency: Currency): CrmData {
  const day = (offset: number) => addCalendarDays(today, offset);
  const createdDate = day(-20);
  const salespeople = PEOPLE.map(([id, name, team, role]): Salesperson => ({
    id,
    name,
    team,
    role,
    email: name.toLowerCase().replace(' ', '.') + '@relay.example',
  }));
  const contacts = CONTACTS.map(([id, company, name, industry], index): Contact => ({
    id,
    company,
    name,
    industry,
    createdDate,
    notes: '',
    email:
      name.split(' ')[0].toLowerCase() +
      '@' +
      company.toLowerCase().replace(/[^a-z]/g, '') +
      '.example',
    phone: '+1 555 01' + String(index + 1).padStart(2, '0'),
  }));
  const opportunities = OPPORTUNITIES.map(
    ([
      id,
      title,
      contactId,
      stage,
      valueMinor,
      probability,
      ownerId,
      offset,
      priority,
    ]): Opportunity => ({
      id,
      title,
      contactId,
      stage,
      valueMinor,
      probability,
      ownerId,
      priority,
      createdDate,
      expectedCloseDate: day(offset),
      closedDate: stage === 'Won' || stage === 'Lost' ? day(offset) : null,
      lossReason: stage === 'Lost' ? 'Budget deferred' : null,
      source: 'Website',
      notes: 'Initial conversation recorded. Confirm customer requirements and next activity.',
      history: [{ date: createdDate, text: 'Opportunity created' }],
    }),
  );
  const leads = LEADS.map(
    ([id, title, contactId, source, ownerId, status, priority, valueMinor]): Lead => ({
      id,
      title,
      contactId,
      source,
      ownerId,
      status,
      priority,
      valueMinor,
      notes: '',
      createdDate: day(-3),
      convertedOpportunityId: null,
    }),
  );
  const activities = ACTIVITIES.map(
    ([id, title, type, opportunityId, ownerId, offset, status]): Activity => ({
      id,
      title,
      type,
      opportunityId,
      ownerId,
      status,
      dueDate: day(offset),
      notes: '',
      completedDate: status === 'Done' ? day(offset) : null,
    }),
  );
  const communications: readonly Communication[] = [
    {
      id: 'm1',
      subject: 'Discovery meeting notes',
      contactId: 'c3',
      opportunityId: 'd3',
      type: 'Note',
      status: 'Logged',
      date: day(-1),
      body: 'Customer is exploring a phased expansion. Confirm requirements at the next call.',
    },
    {
      id: 'm2',
      subject: 'Pineworks follow-up',
      contactId: 'c5',
      opportunityId: 'd5',
      type: 'Email',
      status: 'Simulated sent',
      date: day(-2),
      body: 'Thanks for reviewing our proposed approach. Please let us know if any questions arise.',
    },
    {
      id: 'm3',
      subject: 'New website inquiry',
      contactId: 'c9',
      opportunityId: null,
      type: 'Inquiry',
      status: 'Unread',
      date: today,
      body: 'Interested in a potential service agreement. Please arrange an introductory conversation.',
    },
  ];
  return {
    currency,
    contacts,
    salespeople,
    leads,
    opportunities,
    activities,
    communications,
    preferences: DEFAULT_PREFERENCES,
    demoGrants: DEFAULT_DEMO_GRANTS,
    audit: [],
    assistant: {
      mode: 'ai',
      messages: [
        {
          role: 'bot',
          text: 'Hi Jamie! I can summarize your pipeline, find overdue activities, draft a follow-up, or guide a CRM task.',
          actions: ['attention', 'forecast', 'guided'],
        },
      ],
    },
  };
}
