import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { DEFAULT_CRM_CURRENCY } from '../core/config/default-currency';
import { CRM_CLOCK } from '../core/local-date-provider';
import { CRM_STORAGE, CRM_STORAGE_KEY } from '../data-access/crm-storage';
import { seedCrm } from '../data-access/fictional-seed';
import {
  DEFAULT_PREFERENCES,
  type Activity,
  type AssistantMessage,
  type Currency,
} from '../domain/crm';
import { DEFAULT_DEMO_GRANTS } from '../domain/demo-persona';
import { CrmStore } from './crm-store';

const TODAY = '2026-01-01';
const PROTOTYPE_KEY = 'relay-crm-v1';
const PROTOTYPE_DATA = '{"prototype":"unchanged"}';
const usdData = seedCrm(TODAY, 'USD');
const manualProbability = { ...DEFAULT_PREFERENCES, autoProbability: false };
const usdFixture = {
  version: 1,
  ...usdData,
  opportunities: [
    {
      ...usdData.opportunities[0],
      valueMinor: 13_579,
      history: [
        { date: '2025-12-19', text: 'Historical change retained.' },
        ...usdData.opportunities[0].history,
      ],
    },
    ...usdData.opportunities.slice(1),
  ],
};

function storageDouble(initial: string | null = null) {
  const entries = new Map([[PROTOTYPE_KEY, PROTOTYPE_DATA]]);
  if (initial !== null) entries.set(CRM_STORAGE_KEY, initial);
  return {
    entries,
    getItem: vi.fn((key: string) => entries.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      entries.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      entries.delete(key);
    }),
    clear: vi.fn(() => entries.clear()),
  };
}

function openStore(
  storage: ReturnType<typeof storageDouble>,
  currency?: Currency,
  clock = () => new Date(2026, 0, 1, 12),
) {
  TestBed.configureTestingModule({
    providers: [
      { provide: CRM_CLOCK, useValue: clock },
      { provide: CRM_STORAGE, useValue: storage },
      ...(currency ? [{ provide: DEFAULT_CRM_CURRENCY, useValue: currency }] : []),
    ],
  });
  return TestBed.inject(CrmStore);
}

function expectOnlyAngularStorage(storage: ReturnType<typeof storageDouble>) {
  expect(storage.entries.get(PROTOTYPE_KEY)).toBe(PROTOTYPE_DATA);
  expect(storage.getItem.mock.calls.flat()).toEqual(expect.arrayContaining([CRM_STORAGE_KEY]));
  expect(storage.getItem.mock.calls.every(([key]) => key === CRM_STORAGE_KEY)).toBe(true);
  expect(storage.setItem.mock.calls.every(([key]) => key === CRM_STORAGE_KEY)).toBe(true);
  expect(storage.removeItem).not.toHaveBeenCalled();
  expect(storage.clear).not.toHaveBeenCalled();
}

afterEach(() => {
  TestBed.resetTestingModule();
  vi.useRealTimers();
});

describe('SET-01–UX-01 snapshot preferences and persona grants', () => {
  it.each(['PHP', 'USD'] as const)('loads legacy %s data without a write', (currency) => {
    const seed = seedCrm(TODAY, currency);
    const audit = [{ time: '2026-01-01T12:00:00.000Z', text: 'Legacy audit' }];
    const assistant = { mode: 'guided', messages: [{ role: 'user', text: 'Legacy conversation' }] };
    const raw = JSON.stringify({
      version: 1,
      ...seed,
      demoGrants: undefined,
      preferences: { autoProbability: false },
      audit,
      assistant,
    });
    const storage = storageDouble(raw);
    const store = openStore(storage);
    expect(store.data()).toEqual({ ...seed, preferences: manualProbability, audit, assistant });
    expect(JSON.parse(store.exportBackup() ?? '')).toMatchObject({
      currency,
      preferences: manualProbability,
      demoGrants: DEFAULT_DEMO_GRANTS,
      audit,
      assistant,
    });
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.entries.get(CRM_STORAGE_KEY)).toBe(raw);
  });

  it.each([
    { preferences: { ...DEFAULT_PREFERENCES, pipelineView: 'grid' } },
    { preferences: { ...DEFAULT_PREFERENCES, assistantEnabled: null } },
    { preferences: { assistantEnabled: true } },
    { demoGrants: { ...DEFAULT_DEMO_GRANTS, administrator: true } },
    { demoGrants: { ...DEFAULT_DEMO_GRANTS, representative: 'false' } },
    { demoGrants: { manager: true } },
    { audit: [{ time: '2026-01-01T12:00:00.000Z', text: 'Partial metadata', actor: 'Casey' }] },
  ])('rejects malformed extensions without rewriting (%j)', (override) => {
    const raw = JSON.stringify({ ...usdFixture, ...override });
    const storage = storageDouble(raw);
    const store = openStore(storage);
    expect(store.status()).toBe('invalid-data');
    expect(storage.entries.get(CRM_STORAGE_KEY)).toBe(raw);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('writes the full dataset, grant and Casey audit entry once, and rejects invalid changes', () => {
    const storage = storageDouble(JSON.stringify(usdFixture));
    const store = openStore(storage);
    expect(store.setDemoGrant('representative', false, true)).toBe('invalid-record');
    store.session.setPersona('administrator');
    expect(store.setDemoGrant('administrator', false, true)).toBe('invalid-record');
    expect(store.setDemoGrant('unknown', false, true)).toBe('invalid-record');
    expect(store.setDemoGrant('representative', false, false)).toBe('confirmation-required');
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(store.setDemoGrant('representative', false, true)).toBe('saved');
    expect(store.setDemoGrant('representative', false, true)).toBe('unchanged');
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    expect(JSON.parse(storage.entries.get(CRM_STORAGE_KEY) ?? '')).toEqual({
      ...usdFixture,
      demoGrants: { ...DEFAULT_DEMO_GRANTS, representative: false },
      audit: [
        {
          time: expect.any(String),
          actor: 'Casey Flores',
          action: 'Revoke persona',
          record: 'representative',
          text: 'Jamie Lee — Revoked.',
        },
      ],
    });
    expectOnlyAngularStorage(storage);
    TestBed.resetTestingModule();
    const reloaded = openStore(storage);
    expect(reloaded.enabledPersona('representative')).toBeUndefined();
    expect(reloaded.enabledPersona('administrator')).toBeDefined();
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    reloaded.session.setPersona('administrator');
    expect(reloaded.setDemoGrant('representative', true, true)).toBe('saved');
    expect(reloaded.enabledPersona('representative')).toBeDefined();
    expect(storage.setItem).toHaveBeenCalledTimes(2);
  });

  it.each(['read', 'write'] as const)(
    'keeps grant and audit together after a blocked %s',
    (failure) => {
      const raw = JSON.stringify(usdFixture);
      const storage = storageDouble(raw);
      const call = failure === 'read' ? storage.getItem : storage.setItem;
      call.mockImplementationOnce(() => {
        throw new Error('Blocked');
      });
      const store = openStore(storage);
      store.session.setPersona('administrator');
      expect(store.setDemoGrant('representative', false, true)).toBe('saved');
      expect(store.status()).toBe('session-only');
      expect(store.enabledPersona('representative')).toBeUndefined();
      expect(JSON.parse(store.exportBackup() ?? '')).toMatchObject({
        demoGrants: { representative: false },
        audit: [{ actor: 'Casey Flores', record: 'representative' }],
      });
      expect(storage.entries.get(CRM_STORAGE_KEY)).toBe(raw);
      expect(storage.setItem).toHaveBeenCalledTimes(failure === 'read' ? 0 : 1);
    },
  );

  it('validates a preference save and blocks assistant mutations without clearing history', () => {
    const storage = storageDouble(JSON.stringify(usdFixture));
    const store = openStore(storage);
    const assistant = store.data()?.assistant;
    expect(store.savePreferences({ ...DEFAULT_PREFERENCES, assistantEnabled: null })).toBe(
      'invalid-record',
    );
    expect(store.savePreferences(DEFAULT_PREFERENCES)).toBe('unchanged');
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(
      store.savePreferences({
        ...DEFAULT_PREFERENCES,
        pipelineView: 'list',
        assistantEnabled: false,
      }),
    ).toBe('saved');
    expect(store.setAssistantMode('human')).toBe('invalid-record');
    expect(store.appendAssistantMessages([{ role: 'user', text: 'Not added' }])).toBe(
      'invalid-record',
    );
    expect(store.createHandoff({ ownerId: 'u1', subject: 'Not added', body: 'Not added' })).toBe(
      'invalid-record',
    );
    expect(store.data()?.assistant).toEqual(assistant);
    expect(store.recentAudit()).toMatchObject([
      { actor: 'Signed-out workspace', action: 'Save preferences' },
    ]);
    expect(storage.setItem).toHaveBeenCalledTimes(1);
  });
});

describe('M10 assistant handoffs', () => {
  it('validates before creating an Open handoff with its historical salesperson name', () => {
    const storage = storageDouble(JSON.stringify(usdFixture));
    const store = openStore(storage);
    const draft = { subject: ' Review pricing ', body: ' Check the terms. ', ownerId: 'u1' };
    expect(store.createHandoff({ ...draft, subject: ' '.repeat(200) })).toBe('invalid-record');
    expect(store.createHandoff({ ...draft, body: 'x'.repeat(5001) })).toBe('invalid-record');
    expect(store.createHandoff({ ...draft, ownerId: 'missing' })).toBe('invalid-record');
    expect(storage.setItem).not.toHaveBeenCalled();

    expect(store.createHandoff(draft)).toBe('saved');
    const handoff = store.data()!.communications[0];
    expect(handoff).toMatchObject({
      type: 'Handoff',
      status: 'Open',
      subject: 'Review pricing',
      body: 'Check the terms.',
      ownerId: 'u1',
      ownerName: 'Jamie Lee',
      opportunityId: null,
      contactId: null,
    });
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    expect(store.setAssistantMode('human')).toBe('saved');
    TestBed.resetTestingModule();
    const reloaded = openStore(storage);
    expect(reloaded.data()?.assistant.mode).toBe('human');
    expect(reloaded.data()?.communications[0]).toEqual(handoff);
  });
});

describe('M07 local communications', () => {
  const draft = {
    subject: ' Follow-up ',
    body: ' Confirm delivery. ',
    type: 'Note' as const,
    opportunityId: null,
    contactId: null,
  };

  it('uses the opportunity contact, guards both links and deletes only on confirmation (AC-13, AC-21)', () => {
    const storage = storageDouble(
      JSON.stringify({
        ...usdFixture,
        leads: [],
        activities: [],
        communications: [],
      }),
    );
    const store = openStore(storage);
    expect(store.logCommunication({ ...draft, opportunityId: 'd1', contactId: 'c2' })).toBe(
      'saved',
    );
    const message = store.data()!.communications[0];
    expect(message).toMatchObject({
      subject: 'Follow-up',
      body: 'Confirm delivery.',
      status: 'Logged',
      contactId: 'c1',
      date: TODAY,
    });
    expect(store.deleteOpportunity('d1', true)).toBe('linked-record');
    expect(store.deleteCommunication(message.id, false)).toBe('confirmation-required');
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    expect(store.deleteCommunication(message.id, true)).toBe('saved');
    expect(store.deleteCommunication(message.id, true)).toBe('unchanged');
    expect(store.deleteOpportunity('d1', false)).toBe('confirmation-required');
    expect(store.logCommunication({ ...draft, contactId: 'c10', type: 'Call' })).toBe('saved');
    expect(store.deleteContact('c10', true)).toBe('linked-record');
    expect(store.data()!.communications[0]).toMatchObject({ type: 'Call', status: 'Logged' });
    expect(storage.setItem).toHaveBeenCalledTimes(3);
  });

  it('rejects stale links and invalid text, and accepts both maxima without truncation', () => {
    const storage = storageDouble(JSON.stringify(usdFixture));
    const store = openStore(storage);
    for (const invalid of [
      { subject: ' ' },
      { body: '  ' },
      { subject: 'x'.repeat(201) },
      { body: 'x'.repeat(5001) },
      { contactId: 'missing' },
      { opportunityId: 'missing' },
    ]) {
      expect(store.logCommunication({ ...draft, ...invalid })).toBe('invalid-record');
    }
    expect(storage.setItem).not.toHaveBeenCalled();
    const subject = 'x'.repeat(200);
    const body = 'x'.repeat(5000);
    expect(store.logCommunication({ ...draft, type: 'Email', subject, body })).toBe('saved');
    expect(store.data()!.communications[0]).toMatchObject({
      subject,
      body,
      status: 'Simulated sent',
    });
    expect(storage.setItem).toHaveBeenCalledTimes(1);
  });

  it('counts only Open and Unread and writes each permitted transition once (AC-13, AC-15)', () => {
    const handoff = {
      ...draft,
      id: 'request',
      date: TODAY,
      type: 'Handoff',
      status: 'Open',
      ownerId: 'u1',
      ownerName: 'Jamie Lee',
    };
    const storage = storageDouble(
      JSON.stringify({
        ...usdFixture,
        communications: [handoff, ...usdFixture.communications],
      }),
    );
    const store = openStore(storage);
    expect(store.inboxCount()).toBe(2);
    expect(store.logCommunication({ ...draft, type: 'Inquiry' })).toBe('saved');
    const manual = store.data()!.communications[0];
    expect(manual.status).toBe('Logged');
    expect(store.markInquiryRead(manual.id)).toBe('unchanged');
    expect(store.markInquiryRead('request')).toBe('invalid-record');
    expect(store.resolveHandoff('m3')).toBe('invalid-record');
    expect(store.markInquiryRead('m3')).toBe('saved');
    expect(store.markInquiryRead('m3')).toBe('unchanged');
    expect(store.inboxCount()).toBe(1);
    expect(store.resolveHandoff('request')).toBe('saved');
    expect(store.resolveHandoff('request')).toBe('unchanged');
    expect(store.inboxCount()).toBe(0);
    expect(store.data()!.communications.find(({ id }) => id === 'request')).toEqual({
      ...handoff,
      status: 'Resolved',
    });
    expect(storage.setItem).toHaveBeenCalledTimes(3);
    expectOnlyAngularStorage(storage);
  });
});

describe('M06 activity lifecycle', () => {
  it('updates independent pending and due counts across lifecycle and midnight (AC-10)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 23, 59, 59, 900));
    const store = openStore(
      storageDouble(JSON.stringify({ ...usdFixture, activities: [] })),
      undefined,
      () => new Date(),
    );
    const draft = {
      title: 'Follow up',
      notes: '',
      type: 'Call',
      opportunityId: null,
      ownerId: null,
    } as const;
    for (const dueDate of ['2025-12-31', TODAY, '2026-01-02']) {
      expect(store.saveActivity({ ...draft, dueDate }, null)).toBe('saved');
    }
    const todayActivity = store.due()[1];
    const counts = () => [store.pendingActivityCount(), store.due().length];
    expect(counts()).toEqual([3, 2]);
    expect(store.setActivityStatus(todayActivity.id, 'Done')).toBe('saved');
    expect(counts()).toEqual([2, 1]);
    expect(
      store.saveActivity({ ...draft, title: 'Updated', dueDate: TODAY }, todayActivity.id),
    ).toBe('saved');
    const current = () => store.data()?.activities.find(({ id }) => id === todayActivity.id);
    expect(current()).toMatchObject({ title: 'Updated', status: 'Done', completedDate: TODAY });
    expect(store.setActivityStatus(todayActivity.id, 'Pending')).toBe('saved');
    expect(current()).toMatchObject({ status: 'Pending', completedDate: null });
    expect(counts()).toEqual([3, 2]);
    vi.advanceTimersByTime(100);
    expect(counts()).toEqual([3, 3]);
  });

  it('rejects invalid drafts and only deletes with confirmation (AC-21)', () => {
    const linked: Activity = { ...usdFixture.activities[0], status: 'Done', completedDate: TODAY };
    const store = openStore(
      storageDouble(
        JSON.stringify({
          ...usdFixture,
          activities: [linked],
          leads: [],
          communications: [],
        }),
      ),
    );
    expect(store.saveActivity({ ...linked, title: ' ' }, linked.id)).toBe('invalid-record');
    expect(store.saveActivity({ ...linked, opportunityId: 'missing' }, linked.id)).toBe(
      'invalid-record',
    );
    expect(store.saveActivity({ ...linked, ownerId: 'missing' }, linked.id)).toBe('invalid-record');
    expect(store.saveActivity({ ...linked, dueDate: '2026-02-30' }, linked.id)).toBe(
      'invalid-record',
    );
    expect(store.deleteOpportunity(linked.opportunityId!, true)).toBe('linked-record');
    expect(store.deleteActivity(linked.id, false)).toBe('confirmation-required');
    expect(store.data()?.activities).toEqual([linked]);
    expect(store.deleteActivity(linked.id, true)).toBe('saved');
    expect(store.deleteOpportunity(linked.opportunityId!, false)).toBe('confirmation-required');
  });
});

describe('M05 sales record changes', () => {
  it('confirms archives, requires restoration and converts once in one persisted change', () => {
    const storage = storageDouble();
    const store = openStore(storage);
    const lead = store.data()!.leads[0];
    const draft = {
      title: 'Converted review',
      ownerId: 'u3',
      valueMinor: 120,
      expectedCloseDate: '2026-01-31',
    };
    expect(store.changeLeadStatus(lead.id, 'archive')).toBe('confirmation-required');
    expect(store.changeLeadStatus(lead.id, 'archive', true)).toBe('saved');
    expect(store.changeLeadStatus(lead.id, 'qualify')).toBe('invalid-record');
    expect(store.saveLead({ ...lead, status: 'Qualified' })).toBe('invalid-record');
    expect(store.convertLead(lead.id, 'converted', draft)).toBe('invalid-record');
    expect(store.changeLeadStatus(lead.id, 'restore')).toBe('saved');
    expect(store.data()!.leads[0].status).toBe('New');
    expect(store.changeLeadStatus(lead.id, 'qualify')).toBe('saved');
    storage.setItem.mockClear();
    expect(store.convertLead(lead.id, 'converted', draft)).toBe('saved');
    expect(store.convertLead(lead.id, 'duplicate', draft)).toBe('invalid-record');
    expect(store.saveLead({ ...lead, title: 'Cannot rewrite lead' })).toBe('invalid-record');
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    const opportunity = store.data()!.opportunities.at(-1)!;
    expect(opportunity).toMatchObject({
      ...draft,
      stage: 'Qualified',
      probability: 45,
      contactId: lead.contactId,
      source: lead.source,
      priority: lead.priority,
      notes: lead.notes,
      createdDate: TODAY,
    });
    expect(store.data()!.leads[0]).toMatchObject({
      status: 'Converted',
      convertedOpportunityId: opportunity.id,
      contactId: lead.contactId,
    });
    expect(store.saveOpportunity({ ...opportunity, contactId: 'c2' })).toBe('saved');
    expect(store.data()!.leads[0].contactId).toBe(lead.contactId);
    expect(store.deleteOpportunity(opportunity.id, true)).toBe('linked-record');
  });

  it('validates reference integrity and guards completed activity and communication links independently', () => {
    const prototype = usdFixture.opportunities[0];
    const storage = storageDouble(
      JSON.stringify({
        ...usdFixture,
        opportunities: [
          ...usdFixture.opportunities,
          { ...prototype, id: 'task-only' },
          { ...prototype, id: 'message-only' },
        ],
        activities: usdFixture.activities.map((task) =>
          task.status === 'Done' ? { ...task, opportunityId: 'task-only' } : task,
        ),
        communications: usdFixture.communications.map((message) => ({
          ...message,
          opportunityId: 'message-only',
        })),
      }),
    );
    const store = openStore(storage);
    expect(store.status()).toBe('stored');
    expect(store.deleteOpportunity('task-only', true)).toBe('linked-record');
    expect(store.deleteOpportunity('message-only', true)).toBe('linked-record');
    expect(store.saveLead({ ...usdFixture.leads[0], contactId: 'missing' })).toBe('invalid-record');
    expect(store.saveOpportunity({ ...prototype, ownerId: 'missing' })).toBe('invalid-record');
    expect(store.saveOpportunity({ ...prototype, probability: 101 })).toBe('invalid-record');
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('enforces closing and reopening on the saved record without changing linked tasks', () => {
    const store = openStore(storageDouble());
    const lead = store.data()!.opportunities[0];
    const activities = store.data()!.activities;
    expect(store.moveOpportunity(lead.id, 'Lost', '   ')).toBe('invalid-record');
    expect(store.moveOpportunity(lead.id, 'Proposal')).toBe('saved');
    expect(store.data()!.opportunities[0].probability).toBe(75);
    expect(store.savePreferences(manualProbability)).toBe('saved');
    expect(store.moveOpportunity(lead.id, 'New')).toBe('saved');
    expect(store.data()!.opportunities[0].probability).toBe(75);
    expect(store.moveOpportunity(lead.id, 'Lost', ' Pricing ')).toBe('saved');
    expect(store.data()!.opportunities[0]).toMatchObject({
      probability: 0,
      closedDate: TODAY,
      lossReason: 'Pricing',
    });
    expect(
      store.saveOpportunity({
        ...store.data()!.opportunities[0],
        stage: 'Qualified',
        probability: 0,
      }),
    ).toBe('saved');
    const reopened = store.data()!.opportunities[0];
    expect(reopened).toMatchObject({
      probability: 45,
      closedDate: null,
      lossReason: null,
      expectedCloseDate: lead.expectedCloseDate,
    });
    expect(reopened.history[0].text).toBe('Stage changed: Lost → Qualified');
    expect(reopened.history[1].text).toBe('Stage changed: New → Lost · Pricing');
    expect(store.data()!.activities).toBe(activities);
  });
});

describe('CRM store initialization and persistence (AC-01, AC-17 and AC-18)', () => {
  it.each([undefined, 'USD'] as const)(
    'seeds and resets using application configuration %s',
    (configuration) => {
      const storage = storageDouble();
      const store = openStore(storage, configuration);
      const currency = configuration ?? 'PHP';
      expect(store.status()).toBe('stored');
      expect(store.currency()).toBe(currency);
      expect(storage.setItem).toHaveBeenCalledTimes(1);
      const result = store.data()!;
      expect([
        result.contacts.length,
        result.salespeople.length,
        result.leads.length,
        result.opportunities.length,
        result.activities.length,
        result.communications.length,
      ]).toEqual([13, 4, 4, 9, 9, 3]);
      expect(result.contacts[0].createdDate).toBe('2025-12-12');
      expect(result.opportunities[0].expectedCloseDate).toBe('2026-01-06');
      expect(store.metrics()).toEqual({
        openCount: 6,
        openValueMinor: 11_140_000n,
        forecastMinor: 5_270_000n,
        wonValueMinor: 4_900_000n,
        winRate: 67,
        activeLeadValueMinor: 7_550_000n,
      });
      expect(store.due().map(({ id }) => id)).toEqual(['a1', 'a2', 'a3']);

      store.savePreferences(manualProbability);
      store.setAssistantMode('guided');
      storage.setItem.mockClear();
      store.reset(true);
      expect(storage.setItem).toHaveBeenCalledTimes(1);
      expect(store.data()).toEqual(result);
      expect(JSON.parse(storage.entries.get(CRM_STORAGE_KEY)!)).toMatchObject({
        version: 1,
        currency,
      });
      expectOnlyAngularStorage(storage);
    },
  );

  it('preserves explicit USD, amounts and history across PHP-configured load, edit, reload and backup', () => {
    const original = JSON.stringify(usdFixture, null, 2);
    const storage = storageDouble(original);
    const store = openStore(storage);
    expect(store.currency()).toBe('USD');
    expect(store.status()).toBe('stored');
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.entries.get(CRM_STORAGE_KEY)).toBe(original);

    expect(store.saveContact({ ...usdFixture.contacts[0], name: '  Fictional Editor  ' })).toBe(
      'saved',
    );
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    store.savePreferences(manualProbability);
    store.setAssistantMode('guided');
    store.appendAssistantMessages([{ role: 'user', text: 'Show my pipeline.' }]);
    expect(storage.setItem).toHaveBeenCalledTimes(4);
    const edited = storage.entries.get(CRM_STORAGE_KEY);
    storage.setItem.mockClear();
    TestBed.resetTestingModule();
    const reloaded = openStore(storage);

    expect(reloaded.currency()).toBe('USD');
    expect(reloaded.data()?.opportunities).toEqual(usdFixture.opportunities);
    expect(reloaded.data()?.leads).toEqual(usdFixture.leads);
    expect(reloaded.data()?.contacts[0].name).toBe('Fictional Editor');
    expect(reloaded.data()?.preferences.autoProbability).toBe(false);
    expect(reloaded.data()?.assistant.mode).toBe('guided');
    expect(reloaded.data()?.assistant.messages.at(-1)?.text).toBe('Show my pipeline.');
    expect(JSON.parse(reloaded.exportBackup()!)).toEqual(JSON.parse(edited!));
    reloaded.reset(false);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.entries.get(CRM_STORAGE_KEY)).toBe(edited);

    reloaded.reset(true);
    expect(reloaded.currency()).toBe('PHP');
    expect(reloaded.data()).toEqual(seedCrm(TODAY, 'PHP'));
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    expectOnlyAngularStorage(storage);
  });

  it('reads legacy v1 emails without permitting new invalid submissions', () => {
    const contact = { ...usdFixture.contacts[0], email: 'alice@bad!.example' };
    const person = { ...usdFixture.salespeople[0], email: 'rep@bad!.example' };
    const raw = JSON.stringify({
      ...usdFixture,
      contacts: [contact, ...usdFixture.contacts.slice(1)],
      salespeople: [person, ...usdFixture.salespeople.slice(1)],
    });
    const storage = storageDouble(raw);
    const store = openStore(storage);
    expect(store.status()).toBe('stored');
    expect(store.data()?.contacts[0]).toEqual(contact);
    expect(store.data()?.salespeople[0]).toEqual(person);
    expect(store.saveContact(contact)).toBe('invalid-record');
    expect(store.saveSalesperson(person)).toBe('invalid-record');
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it.each([
    ['malformed JSON', '{ "version": 1,'],
    ['missing currency', JSON.stringify({ ...usdFixture, currency: undefined })],
    ['unsupported currency', JSON.stringify({ ...usdFixture, currency: 'EUR' })],
    ['unknown schema', JSON.stringify({ ...usdFixture, version: 2 })],
    ['missing payload', JSON.stringify({ ...usdFixture, contacts: null })],
    [
      'fractional stored money',
      JSON.stringify({
        ...usdFixture,
        opportunities: [{ ...usdFixture.opportunities[0], valueMinor: 1.01 }],
      }),
    ],
    ['broken relationship', JSON.stringify({ ...usdFixture, salespeople: [] })],
  ])('preserves %s until confirmed reset', (_description, raw) => {
    const storage = storageDouble(raw);
    const store = openStore(storage, 'USD');
    expect(store.status()).toBe('invalid-data');
    expect(store.data()).toBeNull();
    expect(store.currency()).toBeNull();
    expect(store.saveContact(usdFixture.contacts[0])).toBe('invalid-data');
    expect(store.savePreferences(manualProbability)).toBe('invalid-data');
    expect(store.exportBackup()).toBeNull();
    store.reset(false);
    expect(storage.entries.get(CRM_STORAGE_KEY)).toBe(raw);
    expect(storage.setItem).not.toHaveBeenCalled();

    store.reset(true);
    expect(store.status()).toBe('stored');
    expect(store.data()).toEqual(seedCrm(TODAY, 'USD'));
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    expectOnlyAngularStorage(storage);
  });

  it('uses session-only data if a read fails without risking the unread saved value', () => {
    const storage = storageDouble(JSON.stringify(usdFixture));
    storage.getItem.mockImplementationOnce(() => {
      throw new Error('Storage blocked');
    });
    const store = openStore(storage);
    expect(store.status()).toBe('session-only');
    expect(store.currency()).toBe('PHP');
    expect(store.savePreferences(manualProbability)).toBe('saved');
    expect(store.data()?.preferences.autoProbability).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.entries.get(CRM_STORAGE_KEY)).toBe(JSON.stringify(usdFixture));
    expectOnlyAngularStorage(storage);
  });

  it('keeps failed writes in memory and persists them on a later successful operation', () => {
    const storage = storageDouble(JSON.stringify(usdFixture));
    const store = openStore(storage);
    storage.setItem.mockImplementationOnce(() => {
      throw new Error('Quota exceeded');
    });
    expect(store.savePreferences(manualProbability)).toBe('saved');
    expect(store.status()).toBe('session-only');
    expect(store.data()?.preferences.autoProbability).toBe(false);
    expect(storage.entries.get(CRM_STORAGE_KEY)).toBe(JSON.stringify(usdFixture));

    store.setAssistantMode('guided');
    expect(store.status()).toBe('stored');
    expect(storage.setItem).toHaveBeenCalledTimes(2);
    expect(JSON.parse(storage.entries.get(CRM_STORAGE_KEY)!)).toMatchObject({
      currency: 'USD',
      preferences: { autoProbability: false },
      assistant: { mode: 'guided' },
    });
    expectOnlyAngularStorage(storage);
  });

  it('keeps the invalid-data recovery guard if a confirmed reset fails to persist', () => {
    const storage = storageDouble('corrupt');
    const store = openStore(storage);
    storage.setItem.mockImplementationOnce(() => {
      throw new Error('Quota exceeded');
    });
    store.reset(true);
    expect(store.status()).toBe('invalid-data');
    expect(store.savePreferences(manualProbability)).toBe('invalid-data');
    expect(storage.entries.get(CRM_STORAGE_KEY)).toBe('corrupt');
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    store.reset(true);
    expect(store.status()).toBe('stored');
    expectOnlyAngularStorage(storage);
  });
});

describe('CRM store logical edits and derived state', () => {
  it('keeps the latest 100 audit entries and 60 messages, showing 10 recent audit entries (AC-22)', () => {
    const storage = storageDouble();
    const store = openStore(storage);
    for (let index = 0; index < 105; index++) {
      store.saveContact({ ...usdFixture.contacts[0], name: `Editor ${index}` });
    }
    const messages = Array.from({ length: 65 }, (_, index): AssistantMessage => ({
      role: 'user',
      text: `Message ${index}`,
    }));
    store.appendAssistantMessages(messages);
    expect(storage.setItem).toHaveBeenCalledTimes(107);
    TestBed.resetTestingModule();
    storage.setItem.mockClear();
    const reloaded = openStore(storage);
    expect(reloaded.data()?.audit).toHaveLength(100);
    expect(reloaded.data()?.audit[99].text).toBe('Contact saved: Editor 5');
    expect(reloaded.recentAudit()).toHaveLength(10);
    expect(reloaded.recentAudit()[0].text).toBe('Contact saved: Editor 104');
    expect(reloaded.data()?.assistant.messages).toEqual(messages.slice(-60));
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('does not write rejected or unconfirmed operations', () => {
    const storage = storageDouble(JSON.stringify(usdFixture));
    const store = openStore(storage);
    const contact = usdFixture.contacts[0];
    expect(store.saveContact({ ...contact, name: ' ' })).toBe('invalid-record');
    expect(store.saveContact({ ...contact, id: 'new', email: contact.email.toUpperCase() })).toBe(
      'duplicate-email',
    );
    expect(store.deleteContact(contact.id, true)).toBe('linked-record');
    expect(store.savePreferences(DEFAULT_PREFERENCES)).toBe('unchanged');
    expect(storage.setItem).not.toHaveBeenCalled();

    expect(store.saveContact({ ...contact, id: 'new', email: '' })).toBe('saved');
    expect(store.deleteContact('new', false)).toBe('confirmation-required');
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    expect(store.deleteContact('new', true)).toBe('saved');
    expect(storage.setItem).toHaveBeenCalledTimes(2);
  });

  it('updates due work when local midnight passes and when focus returns', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 23, 59, 59, 900));
    const store = openStore(storageDouble(), undefined, () => new Date());
    expect(store.due()).toHaveLength(3);
    vi.advanceTimersByTime(100);
    expect(store.due()).toHaveLength(4);
    vi.setSystemTime(new Date(2026, 0, 8, 12));
    TestBed.inject(DOCUMENT).defaultView!.dispatchEvent(new Event('focus'));
    expect(store.due()).toHaveLength(8);
  });
});

describe('persona preview', () => {
  it('applies opportunity precedence and does not broaden Alex’s sales scope at a shared contact', () => {
    const storage = storageDouble(
      JSON.stringify({
        ...usdFixture,
        opportunities: usdFixture.opportunities.map((record) =>
          record.id === 'd2' ? { ...record, contactId: 'c1' } : record,
        ),
        communications: [
          ...usdFixture.communications,
          {
            ...usdFixture.communications[0],
            id: 'hidden-link',
            contactId: 'c1',
            opportunityId: 'd2',
          },
          {
            ...usdFixture.communications[0],
            id: 'contact-only',
            contactId: 'c1',
            opportunityId: null,
          },
          { ...usdFixture.communications[0], id: 'unlinked', contactId: null, opportunityId: null },
          {
            ...usdFixture.communications[0],
            id: 'assigned-handoff',
            contactId: null,
            opportunityId: null,
            type: 'Handoff',
            status: 'Open',
            ownerId: 'u1',
            ownerName: 'Jamie Lee',
          },
        ],
      }),
    );
    const store = openStore(storage);
    store.session.setPersona('relationship');
    expect(store.data()?.opportunities.map(({ id }) => id)).toEqual(['d1', 'd8']);
    expect(store.data()?.contacts.map(({ id }) => id)).toEqual(['c1', 'c8', 'c9']);
    expect(store.data()?.communications.map(({ id }) => id)).toEqual(['m3', 'contact-only']);
    expect(store.moveOpportunity('d1', 'Won')).toBe('invalid-record');
    expect(store.deleteCommunication('hidden-link', true)).toBe('unchanged');
    expect(store.setAssistantMode('human')).toBe('invalid-record');
    expect(store.exportBackup()).toBeNull();

    store.session.setPersona('representative');
    expect(store.data()?.communications.map(({ id }) => id)).toContain('assigned-handoff');
    expect(store.data()?.communications.map(({ id }) => id)).not.toContain('unlinked');
    store.session.setPersona('administrator');
    expect(store.data()?.opportunities).toEqual([]);
    expect(JSON.parse(store.exportBackup() ?? '{}')).toEqual(
      JSON.parse(storage.entries.get(CRM_STORAGE_KEY) ?? '{}'),
    );
    store.session.setPersona(null);
    expect(store.data()?.assistant).toEqual(usdFixture.assistant);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('enforces scoped creation without persisting a projected view or temporary grants', () => {
    const storage = storageDouble(JSON.stringify(usdFixture));
    const store = openStore(storage);
    const general = {
      title: 'General follow-up',
      type: 'Task',
      opportunityId: null,
      ownerId: 'u1',
      dueDate: TODAY,
      notes: '',
    } as const;
    const message = {
      subject: 'Follow-up',
      body: 'Check in',
      type: 'Note',
      contactId: null,
      opportunityId: null,
    } as const;

    store.session.setPersona('relationship');
    expect(store.saveActivity(general, null)).toBe('invalid-record');
    expect(store.saveActivity({ ...general, opportunityId: 'd2' }, null)).toBe('invalid-record');
    expect(store.logCommunication(message)).toBe('invalid-record');
    expect(store.logCommunication({ ...message, contactId: 'c1', opportunityId: 'd2' })).toBe(
      'invalid-record',
    );
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(store.saveActivity({ ...general, opportunityId: 'd1' }, null)).toBe('saved');
    expect(store.logCommunication({ ...message, contactId: 'c1' })).toBe('saved');

    store.session.setPersona('team-lead');
    expect(store.saveActivity(general, null)).toBe('invalid-record');
    expect(store.saveActivity({ ...general, ownerId: 'u4' }, null)).toBe('saved');
    const contact = { ...usdFixture.contacts[0], id: 'new-contact', email: '' };
    expect(store.saveContact(contact)).toBe('saved');
    expect(store.data()?.contacts).toContainEqual(contact);
    expect(store.saveContact({ ...contact, email: usdFixture.contacts[0].email })).toBe(
      'duplicate-email',
    );
    store.session.setPersona('representative');
    expect(store.saveActivity({ ...general, ownerId: null }, null)).toBe('invalid-record');
    expect(store.saveActivity(general, null)).toBe('saved');
    store.session.setPersona('team-lead');
    expect(store.data()?.contacts).not.toContainEqual(contact);
    store.session.setPersona(null);
    expect(store.data()?.contacts).toContainEqual(contact);
    expect(store.data()?.opportunities).toEqual(usdFixture.opportunities);
    expect(store.data()?.assistant).toEqual(usdFixture.assistant);
    expect(storage.entries.get(CRM_STORAGE_KEY)).not.toContain('temporaryContacts');
    expectOnlyAngularStorage(storage);
  });
});
