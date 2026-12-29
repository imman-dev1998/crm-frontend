import { BreakpointObserver } from '@angular/cdk/layout';
import { DOCUMENT } from '@angular/common';
import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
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
import { revealWorkspaceFocus } from './layout/workspace-focus';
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
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly mobileNavigation = viewChild<ElementRef<HTMLDialogElement>>('mobileNavigation');
  protected readonly branding = inject(CLIENT_BRANDING);
  protected readonly mobileNavigationOpen = signal(false);
  protected readonly assistantOpen = signal(this.breakpoints.isMatched('(min-width: 1280px)'));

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

  protected dismissNavigationBackdrop(event: MouseEvent): void {
    if (event.target === this.mobileNavigation()?.nativeElement) this.closeNavigation();
  }

  protected toggleAssistant(): void {
    this.assistantOpen.update((open) => !open);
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
