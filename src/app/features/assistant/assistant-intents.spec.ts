import { seedCrm } from '../../data-access/fictional-seed';
import { dueActivities } from '../../domain/crm-rules';
import { dueReply, genericFollowUp, leadsReply, matchRequest } from './assistant-intents';

const today = '2026-01-15';
const data = seedCrm(today, 'USD');

describe('M10 assistant intent matching', () => {
  it.each([
    ['Can an agent help?', 'handoff'],
    ['Create a contact', 'newContact'],
    ['Capture a lead', 'newLead'],
    ['Schedule a meeting', 'schedule'],
    ['What is due?', 'attention'],
    ['Summarize the pipeline', 'forecast'],
    ['Top qualified leads', 'leads'],
  ])('matches %s to %s', (query, action) => {
    expect(matchRequest(query, data)).toEqual({ action });
  });

  it('matches company names case-insensitively and prefers an explicit deal title', () => {
    const renewal = data.opportunities[0];
    const pilot = { ...renewal, id: 'pilot', title: 'Harbor Studio pilot' };
    const fixture = { ...data, opportunities: [renewal, pilot] };
    expect(matchRequest('Tell me about HARBOR Studio!', fixture)).toEqual({
      opportunity: 'details',
      matches: [renewal, pilot],
      specific: true,
    });
    expect(matchRequest('Draft an email for Harbor Studio pilot', fixture)).toEqual({
      opportunity: 'draft',
      matches: [pilot],
      specific: true,
    });
    expect(matchRequest('What about the harbor studios?', fixture)).toBeNull();
  });

  it('distinguishes an unknown target from a generic draft and unsupported text', () => {
    expect(matchRequest('Draft a follow-up for Example Inc', data)).toMatchObject({
      opportunity: 'draft',
      matches: [],
      specific: true,
    });
    expect(matchRequest('Draft an email to follow up', data)).toMatchObject({
      opportunity: 'draft',
      matches: [],
      specific: false,
    });
    expect(matchRequest('Tell me a joke', data)).toBeNull();
  });

  it('keeps the company choice when a deal has the same normalized title', () => {
    const sharedTitle = { ...data.opportunities[0], title: 'Harbor Studio!' };
    const pilot = { ...sharedTitle, id: 'pilot', title: 'Harbor Studio pilot' };
    const fixture = { ...data, opportunities: [sharedTitle, pilot] };
    expect(matchRequest('Tell me about Harbor Studio', fixture)).toEqual({
      opportunity: 'details',
      matches: [sharedTitle, pilot],
      specific: true,
    });
    expect(matchRequest('Draft an email for Harbor Studio pilot', fixture)).toEqual({
      opportunity: 'draft',
      matches: [pilot],
      specific: true,
    });
  });

  it('ignores a handoff keyword inside a record name, but not outside it', () => {
    const contact = { ...data.contacts[0], company: 'Human Systems' };
    const renewal = { ...data.opportunities[0], title: 'Human Systems renewal' };
    const fixture = { ...data, contacts: [contact], opportunities: [renewal] };
    expect(matchRequest('Tell me about Human Systems', fixture)).toEqual({
      opportunity: 'details',
      matches: [renewal],
      specific: true,
    });
    expect(matchRequest('Draft an email for Human Systems renewal', fixture)).toEqual({
      opportunity: 'draft',
      matches: [renewal],
      specific: true,
    });
    expect(matchRequest('Can a human help with Human Systems?', fixture)).toEqual({
      action: 'handoff',
    });
  });

  it('distinguishes an explicit handoff request from a lookup for the company Agent', () => {
    const contact = { ...data.contacts[0], company: 'Agent' };
    const renewal = data.opportunities[0];
    const fixture = { ...data, contacts: [contact], opportunities: [renewal] };

    expect(matchRequest('Can an agent help?', fixture)).toEqual({ action: 'handoff' });
    expect(matchRequest('Can I speak to an agent?', fixture)).toEqual({ action: 'handoff' });
    expect(matchRequest('I would like to speak to an agent.', fixture)).toEqual({
      action: 'handoff',
    });
    expect(matchRequest('Can I speak to an agent about my renewal?', fixture)).toEqual({
      action: 'handoff',
    });
    expect(matchRequest('Tell me about Agent', fixture)).toEqual({
      opportunity: 'details',
      matches: [renewal],
      specific: true,
    });
  });

  it('recognizes a first-person handoff request even when its wording matches a deal title', () => {
    const contact = { ...data.contacts[0], company: 'Agent' };
    const renewal = { ...data.opportunities[0], title: 'Speak to an Agent About Renewal' };
    const pilot = { ...renewal, id: 'agent-pilot', title: 'Agent pilot' };
    const fixture = { ...data, contacts: [contact], opportunities: [renewal, pilot] };

    expect(matchRequest('Can I speak to an agent about renewal?', fixture)).toEqual({
      action: 'handoff',
    });
  });

  it.each(['Speak to an Agent About Renewal', 'Can an Agent Help with Renewal'])(
    'distinguishes handoff phrasing inside the deal title "%s" from an explicit request',
    (title) => {
      const contact = { ...data.contacts[0], company: 'Agent' };
      const renewal = { ...data.opportunities[0], title };
      const fixture = { ...data, contacts: [contact], opportunities: [renewal] };

      expect(matchRequest(title, fixture)).toEqual({
        opportunity: 'details',
        matches: [renewal],
        specific: true,
      });
      expect(matchRequest(`Draft an email for ${title}`, fixture)).toEqual({
        opportunity: 'draft',
        matches: [renewal],
        specific: true,
      });
      expect(matchRequest(`Can an agent help with ${title}?`, fixture)).toEqual({
        action: 'handoff',
      });
    },
  );

  it('ignores closed and unlinked due work and falls back to the highest open value', () => {
    const due = {
      ...data.activities[0],
      dueDate: today,
      status: 'Pending' as const,
    };
    const activities = [
      { ...due, opportunityId: null },
      { ...due, opportunityId: 'd7' },
    ];
    expect(genericFollowUp(data.opportunities, activities)?.id).toBe('d3');
    expect(
      genericFollowUp(data.opportunities, [...activities, { ...due, opportunityId: 'd1' }])?.id,
    ).toBe('d1');
    expect(genericFollowUp(data.opportunities.slice(6), activities)).toBeUndefined();
  });

  it('reports due work and ranked active leads in the dataset currency', () => {
    const due = dueActivities(data.activities, today);
    expect(dueReply(data, due, today).text).toContain(`${due.length} pending activities`);
    expect(dueReply(data, [], today).text).toBe('No overdue or due-today activities.');
    const leads = leadsReply(data).text;
    expect(leads).toContain('USD');
    expect(leads.indexOf('Bright Peak discovery')).toBeLessThan(
      leads.indexOf('Oak & Tide inquiry'),
    );
  });
});
