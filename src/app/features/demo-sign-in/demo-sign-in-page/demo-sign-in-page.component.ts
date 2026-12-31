import { afterNextRender, Component, ElementRef, inject, viewChild } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { Router, UrlTree } from '@angular/router';
import { CrmStore } from '../../../state/crm-store';
import {
  DEFAULT_WORKSPACE_PATH,
  personaTransition,
  SETTINGS_NAVIGATION,
} from '../../../layout/workspace-navigation';

@Component({
  imports: [MatButton, MatFormField, MatInput, MatLabel],
  host: { '(document:keydown.escape)': 'leave()' },
  selector: 'app-demo-sign-in-page',
  styleUrl: './demo-sign-in-page.component.scss',
  templateUrl: './demo-sign-in-page.component.html',
})
export class DemoSignInPageComponent {
  private readonly router = inject(Router);
  private readonly store = inject(CrmStore);
  private readonly selector = viewChild.required<ElementRef<HTMLSelectElement>>('personaSelector');
  private readonly origin: unknown = this.router.currentNavigation()?.extras.info;
  private leaving = false;
  protected readonly personas = this.store.enabledPersonas;

  constructor() {
    afterNextRender(() => this.selector().nativeElement.focus());
  }

  protected submit(event: Event, value: string): void {
    event.preventDefault();
    const persona = this.store.enabledPersona(value);
    if (!persona || this.leaving) return;
    const path = persona.id === 'administrator' ? SETTINGS_NAVIGATION.path : DEFAULT_WORKSPACE_PATH;
    this.leaving = true;
    void this.router
      .navigate(['/', path], {
        replaceUrl: true,
        info: personaTransition(persona.id),
      })
      .then((navigated) => {
        if (!navigated) this.leaving = false;
      });
  }

  protected leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    const destination = this.origin instanceof UrlTree ? this.origin : '/' + DEFAULT_WORKSPACE_PATH;
    void this.router.navigateByUrl(destination, { replaceUrl: true });
  }
}
