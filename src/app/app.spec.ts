import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { App } from './app';
import { CLIENT_BRANDING, type ClientBranding } from './core/config/client-branding';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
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
    expect(compiled.querySelector('h1')?.textContent).toContain('Hello, CRM');
    expect(TestBed.inject(Title).getTitle()).toBe('CRM');
  });

  it('uses a client display name override in the heading and browser title', async () => {
    const branding: ClientBranding = { displayName: 'Example Client CRM' };
    TestBed.overrideProvider(CLIENT_BRANDING, { useValue: branding });

    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('h1')?.textContent).toContain('Hello, Example Client CRM');
    expect(TestBed.inject(Title).getTitle()).toBe('Example Client CRM');
  });
});
