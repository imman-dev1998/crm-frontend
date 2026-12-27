import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { CLIENT_BRANDING, type ClientBranding } from './core/config/client-branding';
import { SETTINGS_NAVIGATION, WORKSPACE_NAVIGATION } from './layout/workspace-navigation';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('uses CRM as the default display name and browser title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.sidebar .brand-name')?.textContent).toBe('CRM');
    expect(TestBed.inject(Title).getTitle()).toBe('CRM');
  });

  it('uses a client display name override in the heading and browser title', async () => {
    const branding: ClientBranding = { displayName: 'Example Client CRM' };
    TestBed.overrideProvider(CLIENT_BRANDING, { useValue: branding });

    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('.sidebar .brand-name')?.textContent).toBe('Example Client CRM');
    expect(TestBed.inject(Title).getTitle()).toBe('Example Client CRM');
  });

  it('keeps the assistant toggle expanded state in sync and restores focus on close', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const shell: HTMLElement = fixture.nativeElement;
    const toggle = shell.querySelector<HTMLButtonElement>('.assistant-toggle')!;
    const assistant = shell.querySelector<HTMLElement>('#workspace-assistant')!;
    const close = assistant.querySelector<HTMLButtonElement>('[aria-label="Close assistant"]')!;

    if (assistant.hidden) {
      toggle.click();
      await fixture.whenStable();
    }
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-controls')).toBe(assistant.id);

    close.focus();
    expect(document.activeElement).toBe(close);
    close.click();
    await fixture.whenStable();

    expect(assistant.hidden).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);
  });

  it('redirects the root and unknown routes to the Pipeline placeholder', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const shell: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();

    for (const url of ['/', '/missing']) {
      await router.navigateByUrl(url);
      await fixture.whenStable();
      expect(router.url).toBe('/pipeline');
      expect(shell.querySelector('main h1')?.textContent).toBe('Sales pipeline');
      expect(shell.querySelector('.breadcrumb strong')?.textContent).toBe('Pipeline');
      expect(shell.querySelector('.sidebar [aria-current="page"]')?.getAttribute('href')).toBe(
        '/pipeline',
      );
    }
  });

  it('renders all nine approved navigation destinations in prototype order', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const shell: HTMLElement = fixture.nativeElement;
    const links = shell.querySelectorAll('.sidebar nav a');

    expect(
      Array.from(links, (link) => [
        link.getAttribute('href'),
        link.querySelector('.nav-label')?.textContent?.trim(),
      ]),
    ).toEqual([
      ['/overview', 'Overview'],
      ['/leads', 'Leads'],
      ['/pipeline', 'Pipeline'],
      ['/contacts', 'Contacts'],
      ['/activities', 'Activities'],
      ['/sales-teams', 'Sales teams'],
      ['/reports', 'Reports'],
      ['/inbox', 'Inbox'],
      ['/settings', 'Settings'],
    ]);
  });

  it('keeps pages, breadcrumbs, and active links in sync with the route', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const shell: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();

    for (const { path, label } of [...WORKSPACE_NAVIGATION, SETTINGS_NAVIGATION]) {
      await router.navigateByUrl('/' + path);
      await fixture.whenStable();
      expect(shell.querySelector('main h1')?.textContent).toBe(
        path === 'pipeline' ? 'Sales pipeline' : label,
      );
      expect(shell.querySelector('.breadcrumb strong')?.textContent).toBe(label);
      if (path === 'contacts' || path === 'sales-teams') {
        expect(shell.querySelector('main input[type="search"]')).not.toBeNull();
      }
      const activeLinks = shell.querySelectorAll('.sidebar [aria-current="page"]');
      expect(activeLinks).toHaveLength(1);
      expect(activeLinks[0].getAttribute('href')).toBe('/' + path);
    }
  });
});
