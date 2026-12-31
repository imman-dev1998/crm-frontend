import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { SETTINGS_NAVIGATION, WORKSPACE_NAVIGATION } from './workspace-navigation';
import { CrmStore } from '../state/crm-store';
import { DemoSession } from '../state/demo-session';

@Component({
  selector: 'app-workspace-sidebar',
  imports: [NgTemplateOutlet, RouterLink, RouterLinkActive],
  templateUrl: './workspace-sidebar.html',
  styleUrl: './workspace-sidebar.scss',
  host: { '[class.compact]': 'compact()' },
})
export class WorkspaceSidebar {
  protected readonly pendingCount = inject(CrmStore).pendingActivityCount;
  protected readonly inboxCount = inject(CrmStore).inboxCount;
  readonly displayName = input.required<string>();
  readonly compact = input(false);
  private readonly session = inject(DemoSession);
  protected readonly navigationItems = computed(() =>
    this.session.administrator() ? [] : WORKSPACE_NAVIGATION,
  );
  protected readonly settings = SETTINGS_NAVIGATION;
}
