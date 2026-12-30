import { TestBed } from '@angular/core/testing';
import { NavigationStart, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { DEMO_SIGN_IN_SUCCESS } from '../../../layout/workspace-navigation';
import { DemoSignInPageComponent } from './demo-sign-in-page.component';

describe('DemoSignInPageComponent', () => {
  function setup() {
    const events = new Subject<NavigationStart>();
    const navigateByUrl = vi.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: { events, navigateByUrl, currentNavigation: () => null } },
      ],
    });
    const fixture = TestBed.createComponent(DemoSignInPageComponent);
    const page = fixture.componentInstance;
    page['form'].setValue({ email: 'fictional@example.test', password: 'dummy' });
    return { page, events, navigateByUrl };
  }

  beforeEach(() => vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] }));
  afterEach(() => vi.useRealTimers());

  it('runs only one simulation and returns no form values', () => {
    const { page, navigateByUrl } = setup();
    page['submit']();
    page['submit']();
    expect(page['submitting']()).toBe(true);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(600);
    page['leave']();
    expect(navigateByUrl.mock.calls).toEqual([
      ['/pipeline', { replaceUrl: true, info: DEMO_SIGN_IN_SUCCESS }],
    ]);
  });

  it('cancels the simulation as soon as the user exits', () => {
    const { page, navigateByUrl } = setup();
    page['submit']();
    page['leave']();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(600);
    expect(navigateByUrl.mock.calls).toEqual([
      ['/pipeline', { replaceUrl: true, info: undefined }],
    ]);
  });

  it('cancels when another navigation starts, before the outlet is destroyed', () => {
    const { page, events, navigateByUrl } = setup();
    page['submit']();
    events.next(new NavigationStart(1, '/reports', 'popstate'));
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(600);
    expect(navigateByUrl).not.toHaveBeenCalled();
  });
});
