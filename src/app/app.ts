import { BreakpointObserver } from '@angular/cdk/layout';
import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { Title } from '@angular/platform-browser';
import {
  NavigationEnd,
  NavigationSkipped,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router';
import { filter, firstValueFrom, map } from 'rxjs';
import { targetsRoleGrants } from './app.routes';
import { CLIENT_BRANDING } from './core/config/client-branding';
import { Feedback } from './core/feedback';
import type { DemoPersona } from './domain/demo-persona';
import { AssistantPanel } from './features/assistant/assistant-panel';
import { WorkspaceSidebar } from './layout/workspace-sidebar';
import {
  DEMO_SIGN_IN_PATH,
  personaTransition,
  ROLE_GRANTS_PATH,
  SETTINGS_NAVIGATION,
  transitionPersona,
} from './layout/workspace-navigation';
import { revealWorkspaceFocus } from './layout/workspace-focus';
import { canCloseRecordDraft } from './shared/record-form';
import { CrmStore } from './state/crm-store';
import { DemoSession } from './state/demo-session';

@Component({
  host: { '(document:click)': 'dismissDemoAccountOnOutsideClick($event)' },
  imports: [AssistantPanel, MatButton, RouterLink, RouterOutlet, WorkspaceSidebar],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly store = inject(CrmStore);
  protected readonly due = this.store.due;
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly mobileNavigation = viewChild<ElementRef<HTMLDialogElement>>('mobileNavigation');
  private readonly demoAccountTrigger =
    viewChild<ElementRef<HTMLButtonElement>>('demoAccountTrigger');
  private readonly demoAccount = viewChild<ElementRef<HTMLElement>>('demoAccount');
  private readonly assistantToggle = viewChild<MatButton>('assistantToggle');
  private readonly dialogs = inject(MatDialog);
  private readonly feedback = inject(Feedback);
  protected readonly session = inject(DemoSession);
  protected readonly personas = this.store.enabledPersonas;
  protected readonly assistantAvailable = this.store.assistantAvailable;
  protected readonly branding = inject(CLIENT_BRANDING);
  protected readonly mobileNavigationOpen = signal(false);
  private readonly initiallyOpenAssistant =
    this.assistantAvailable() && this.breakpoints.isMatched('(min-width: 1280px)');
  protected readonly assistantOpen = linkedSignal<boolean, boolean>({
    source: this.assistantAvailable,
    computation: (available, previous) => available && !previous && this.initiallyOpenAssistant,
  });
  private readonly assistantOverlayViewport = toSignal(
    this.breakpoints.observe('(max-width: 1180px)').pipe(map(({ matches }) => matches)),
    { requireSync: true },
  );
  protected readonly assistantOverlayOpen = computed(
    () => this.assistantOpen() && this.assistantAvailable() && this.assistantOverlayViewport(),
  );
  protected readonly demoSignInOpen = signal(false);
  protected readonly demoAccountOpen = signal(false);

  private readonly router = inject(Router);
  private readonly navigationEnded = this.router.events.pipe(
    filter((event) => event instanceof NavigationEnd),
  );
  protected readonly pageLabel = toSignal(
    this.navigationEnded.pipe(
      map(() => {
        const label: unknown = this.router.routerState.snapshot.root.firstChild?.data['label'];
        return typeof label === 'string' ? label : 'Overview';
      }),
    ),
    { initialValue: 'Overview' },
  );

  constructor() {
    inject(Title).setTitle(this.branding.displayName);
    this.navigationEnded.pipe(takeUntilDestroyed()).subscribe(() => {
      this.demoAccountOpen.set(false);
      const wasOnSignIn = this.demoSignInOpen();
      const onSignIn =
        this.router.routerState.snapshot.root.firstChild?.routeConfig?.path === DEMO_SIGN_IN_PATH;
      this.demoSignInOpen.set(onSignIn);
      const requested = transitionPersona(this.router.currentNavigation()?.extras.info);
      const persona = this.store.enabledPersona(requested?.id);
      if (persona) this.applyPersona(persona);
      if (wasOnSignIn && !onSignIn) {
        this.focusDemoAccount();
      }
    });
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd || event instanceof NavigationSkipped),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeNavigation());
    this.breakpoints
      .observe('(max-width: 520px)')
      .pipe(
        filter(({ matches }) => !matches),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeNavigation());
  }

  protected openNavigation(): void {
    const dialog = this.mobileNavigation()?.nativeElement;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    this.mobileNavigationOpen.set(true);
  }

  protected closeNavigation(): void {
    const dialog = this.mobileNavigation()?.nativeElement;
    if (dialog?.open) dialog.close();
  }

  protected toggleAssistant(): void {
    this.assistantOpen.update((open) => !open);
  }

  protected toggleDemoAccount(): void {
    if (!this.session.persona()) {
      void this.router.navigate(['/', DEMO_SIGN_IN_PATH], {
        info: this.router.parseUrl(this.router.url),
      });
      return;
    }
    this.demoAccountOpen.update((open) => !open);
  }

  protected dismissDemoAccountOnOutsideClick(event: MouseEvent): void {
    const account = this.demoAccount()?.nativeElement;
    if (this.demoAccountOpen() && account && !event.composedPath().includes(account)) {
      this.demoAccountOpen.set(false);
    }
  }

  protected dismissDemoAccountOnFocusExit(event: FocusEvent): void {
    if (!this.demoAccountOpen()) return;
    const account = this.demoAccount()?.nativeElement;
    const nextFocus = event.relatedTarget;
    if (!(nextFocus instanceof Node && account?.contains(nextFocus))) {
      this.demoAccountOpen.set(false);
    }
  }

  protected dismissDemoAccountOnEscape(event: Event): void {
    if (!this.demoAccountOpen()) return;
    event.preventDefault();
    this.demoAccountOpen.set(false);
    this.demoAccountTrigger()?.nativeElement.focus();
  }

  protected async switchDemoAccount(value: string): Promise<void> {
    if (!this.store.enabledPersona(value) || value === this.session.id()) return;
    if (!(await this.canChangePersona())) return;
    const persona = this.store.enabledPersona(value);
    if (!persona || persona.id === this.session.id()) return;
    const currentPath = this.router.routerState.snapshot.root.firstChild?.routeConfig?.path;
    if (this.leavingRoleGrants()) {
      await this.replaceWithSettings(persona);
      return;
    }
    if (persona.id === 'administrator' && currentPath !== SETTINGS_NAVIGATION.path) {
      await this.router.navigate(['/', SETTINGS_NAVIGATION.path], {
        info: personaTransition(persona.id),
      });
      return;
    }
    // Settings is also available to CRM personas, so keep it when switching from Casey.
    this.applyPersona(persona);
  }

  protected async logOutDemoAccount(): Promise<void> {
    if (!(await this.canChangePersona())) return;
    if (this.leavingRoleGrants() && !(await this.replaceWithSettings())) return;
    this.dialogs.closeAll();
    this.demoAccountOpen.set(false);
    this.session.setPersona(null);
    this.assistantOpen.set(
      this.assistantAvailable() && this.breakpoints.isMatched('(min-width: 1280px)'),
    );
    this.focusDemoAccount();
  }

  private leavingRoleGrants(): boolean {
    // The guard can already have passed while the lazy child is absent from the snapshot.
    return (
      this.router.routerState.snapshot.root.firstChild?.firstChild?.routeConfig?.path ===
        ROLE_GRANTS_PATH || targetsRoleGrants(this.router.currentNavigation())
    );
  }

  private replaceWithSettings(persona?: DemoPersona): Promise<boolean> {
    return this.router.navigate(['/', SETTINGS_NAVIGATION.path], {
      replaceUrl: true,
      // Supersede a pending child even when Settings is still the current URL.
      onSameUrlNavigation: 'reload',
      info: persona && personaTransition(persona.id),
    });
  }

  private async canChangePersona(): Promise<boolean> {
    const decision = canCloseRecordDraft(this.dialogs);
    return typeof decision === 'boolean'
      ? decision
      : firstValueFrom(decision, { defaultValue: false });
  }

  private applyPersona(persona: DemoPersona): void {
    this.dialogs.closeAll();
    this.demoAccountOpen.set(false);
    this.assistantOpen.set(false);
    this.session.setPersona(persona.id);
    this.feedback.success(`Previewing ${persona.name} — ${persona.role}.`);
    this.focusDemoAccount();
  }

  private focusDemoAccount(): void {
    afterNextRender(() => this.demoAccountTrigger()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected collapseAssistantOverlay(): void {
    if (!this.assistantOverlayOpen()) return;
    this.closeAssistant();
  }

  protected closeAssistant(): void {
    this.assistantOpen.set(false);
    this.assistantToggle()?.focus();
  }

  protected revealFocus(): void {
    this.document.defaultView?.requestAnimationFrame(() => {
      revealWorkspaceFocus(this.document.activeElement);
    });
  }
}
