import { NgTemplateOutlet } from '@angular/common';
import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { SETTINGS_NAVIGATION, WORKSPACE_NAVIGATION } from './workspace-navigation';

@Component({
  selector: 'app-workspace-sidebar',
  imports: [NgTemplateOutlet, RouterLink, RouterLinkActive],
  templateUrl: './workspace-sidebar.html',
  styleUrl: './workspace-sidebar.scss',
  host: { '[class.compact]': 'compact()' },
})
export class WorkspaceSidebar {
  readonly displayName = input.required<string>();
  readonly compact = input(false);
  protected readonly navigationItems = WORKSPACE_NAVIGATION;
  protected readonly settings = SETTINGS_NAVIGATION;
}
