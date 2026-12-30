import { BreakpointObserver } from '@angular/cdk/layout';
import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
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
import { filter, map } from 'rxjs';
import { CLIENT_BRANDING } from './core/config/client-branding';
import { DemoAccountDialog, type DemoAccountResult } from './layout/demo-account-dialog';
import { AssistantPanel } from './features/assistant/assistant-panel';
import { WorkspaceSidebar } from './layout/workspace-sidebar';
import { DEMO_SIGN_IN_PATH, DEMO_SIGN_IN_SUCCESS } from './layout/workspace-navigation';
import { revealWorkspaceFocus } from './layout/workspace-focus';
import { openScopedDialog } from './shared/record-form';
import { CrmStore } from './state/crm-store';

@Component({
  imports: [AssistantPanel, MatButton, RouterLink, RouterOutlet, WorkspaceSidebar],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly due = inject(CrmStore).due;
  private readonly document = inject(DOCUMENT);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly mobileNavigation = viewChild<ElementRef<HTMLDialogElement>>('mobileNavigation');
  private readonly demoAccountTrigger =
    viewChild<ElementRef<HTMLButtonElement>>('demoAccountTrigger');
  protected readonly branding = inject(CLIENT_BRANDING);
  protected readonly mobileNavigationOpen = signal(false);
  protected readonly assistantOpen = signal(this.breakpoints.isMatched('(min-width: 1280px)'));
  protected readonly demoSignedIn = signal(false);
  protected readonly demoSignInOpen = signal(false);

  private readonly router = inject(Router);
  private readonly navigationEnded = this.router.events.pipe(
    filter((event) => event instanceof NavigationEnd),
  );
  protected readonly pageLabel = toSignal(
    this.navigationEnded.pipe(
      map(() => {
        const label: unknown = this.router.routerState.snapshot.root.firstChild?.data['label'];
        return typeof label === 'string' ? label : 'Pipeline';
      }),
    ),
    { initialValue: 'Pipeline' },
  );

  constructor() {
    inject(Title).setTitle(this.branding.displayName);
    this.navigationEnded.pipe(takeUntilDestroyed()).subscribe(() => {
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

  protected openDemoAccount(trigger: HTMLButtonElement): void {
    if (!this.demoSignedIn()) {
      void this.router.navigate(['/', DEMO_SIGN_IN_PATH], {
        info: this.router.parseUrl(this.router.url),
      });
      return;
    }
    if (this.dialog.getDialogById('demo-account')) return;
    trigger.focus();
    let closeStarted = false;
    openScopedDialog(
      this.destroyRef,
      this.dialog.open<DemoAccountDialog, undefined, DemoAccountResult>(DemoAccountDialog, {
        id: 'demo-account',
        ariaDescribedBy: 'demo-account-description',
        ariaModal: true,
        closePredicate: () => {
          // Material can accept another close during the exit animation and overwrite the result.
          if (closeStarted) return false;
          closeStarted = true;
          return true;
        },
        width: '420px',
        maxWidth: '96vw',
      }),
    )
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (result === 'logout') this.demoSignedIn.set(false);
      });
  }

  protected collapseAssistantOverlay(toggle: MatButton): void {
    if (!this.breakpoints.isMatched('(max-width: 1180px)')) return;
    this.assistantOpen.set(false);
    toggle.focus();
  }

  protected revealFocus(): void {
    this.document.defaultView?.requestAnimationFrame(() => {
      revealWorkspaceFocus(this.document.activeElement);
    });
  }
}
