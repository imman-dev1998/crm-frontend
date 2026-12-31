import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { DEMO_PERSONAS } from '../../../domain/demo-persona';
import { transitionPersona } from '../../../layout/workspace-navigation';
import { CrmStore } from '../../../state/crm-store';
import { DemoSignInPageComponent } from './demo-sign-in-page.component';

describe('DemoSignInPageComponent', () => {
  function setup() {
    const navigate = vi.fn().mockResolvedValue(true);
    const navigateByUrl = vi.fn().mockResolvedValue(true);
    const enabled = DEMO_PERSONAS.filter(({ id }) => id !== 'team-lead');
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: { navigate, navigateByUrl, currentNavigation: () => null } },
        {
          provide: CrmStore,
          useValue: {
            enabledPersonas: () => enabled,
            enabledPersona: (value: unknown) => enabled.find(({ id }) => id === value),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(DemoSignInPageComponent);
    return { page: fixture.componentInstance, navigate, navigateByUrl };
  }

  it.each([
    ['representative', '/overview'],
    ['administrator', '/settings'],
  ])('routes %s to %s with transient persona context', (persona, path) => {
    const { page, navigate } = setup();
    page['submit'](new Event('submit'), persona);
    page['submit'](new Event('submit'), persona);

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate.mock.calls[0][0]).toEqual(['/', path.slice(1)]);
    expect(transitionPersona(navigate.mock.calls[0][1].info)?.id).toBe(persona);
  });

  it('does not activate unknown or revoked personas or activate after cancelling', () => {
    const { page, navigate, navigateByUrl } = setup();
    page['submit'](new Event('submit'), 'unknown');
    page['submit'](new Event('submit'), 'team-lead');
    page['leave']();
    page['submit'](new Event('submit'), 'manager');

    expect(navigate).not.toHaveBeenCalled();
    expect(navigateByUrl).toHaveBeenCalledWith('/overview', { replaceUrl: true });
  });
});
