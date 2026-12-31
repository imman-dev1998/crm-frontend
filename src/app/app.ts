import { BreakpointObserver } from '@angular/cdk/layout';
import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { Title } from '@angular/platform-browser';
import {
  NavigationEnd,
  NavigationSkipped,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router';
import { filter, map } from 'rxjs';
import { CLIENT_BRANDING } from './core/config/client-branding';
import { AssistantPanel } from './features/assistant/assistant-panel';
import { WorkspaceSidebar } from './layout/workspace-sidebar';
import { DEMO_SIGN_IN_PATH, DEMO_SIGN_IN_SUCCESS } from './layout/workspace-navigation';
import { revealWorkspaceFocus } from './layout/workspace-focus';
import { CrmStore } from './state/crm-store';

@Component({
  host: { '(document:click)': 'dismissDemoAccountOnOutsideClick($event)' },
  imports: [AssistantPanel, MatButton, RouterLink, RouterOutlet, WorkspaceSidebar],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly due = inject(CrmStore).due;
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly mobileNavigation = viewChild<ElementRef<HTMLDialogElement>>('mobileNavigation');
  private readonly demoAccountTrigger =
    viewChild<ElementRef<HTMLButtonElement>>('demoAccountTrigger');
  private readonly demoAccount = viewChild<ElementRef<HTMLElement>>('demoAccount');
  protected readonly branding = inject(CLIENT_BRANDING);
  protected readonly mobileNavigationOpen = signal(false);
  protected readonly assistantOpen = signal(this.breakpoints.isMatched('(min-width: 1280px)'));
  private readonly assistantOverlayViewport = toSignal(
    this.breakpoints.observe('(max-width: 1180px)').pipe(map(({ matches }) => matches)),
    { requireSync: true },
  );
  protected readonly assistantOverlayOpen = computed(
    () => this.assistantOpen() && this.assistantOverlayViewport(),
  );
  protected readonly demoSignedIn = signal(false);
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
      if (wasOnSignIn && !onSignIn) {
        if (this.router.currentNavigation()?.extras.info === DEMO_SIGN_IN_SUCCESS) {
          this.demoSignedIn.set(true);
        }
        afterNextRender(() => this.demoAccountTrigger()?.nativeElement.focus(), {
          injector: this.injector,
        });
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
    if (!this.demoSignedIn()) {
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

  protected logOutDemoAccount(): void {
    this.demoAccountOpen.set(false);
    this.demoSignedIn.set(false);
    afterNextRender(() => this.demoAccountTrigger()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected collapseAssistantOverlay(toggle: MatButton): void {
    if (!this.assistantOverlayOpen()) return;
    this.closeAssistant(toggle);
  }

  protected closeAssistant(toggle: MatButton): void {
    this.assistantOpen.set(false);
    toggle.focus();
  }

  protected revealFocus(): void {
    this.document.defaultView?.requestAnimationFrame(() => {
      revealWorkspaceFocus(this.document.activeElement);
    });
  }
}
