import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { Confirmation } from '../../core/confirmation';
import { Feedback } from '../../core/feedback';
import { DEMO_PERSONAS, DEMO_PERSONA_SCOPES, type DemoPersona } from '../../domain/demo-persona';
import { RETURN_FROM_ROLE_GRANTS } from '../../layout/workspace-navigation';
import { CrmStore } from '../../state/crm-store';

@Component({
  imports: [MatButton, RouterLink],
  templateUrl: './role-grants-page.html',
  styleUrl: './settings-page.scss',
})
export class RoleGrantsPage {
  protected readonly store = inject(CrmStore);
  protected readonly personas = DEMO_PERSONAS;
  protected readonly scopes = DEMO_PERSONA_SCOPES;
  protected readonly returnInfo = RETURN_FROM_ROLE_GRANTS;
  private readonly confirmation = inject(Confirmation);
  private readonly feedback = inject(Feedback);
  private readonly scope = inject(DestroyRef);

  protected confirmGrant(
    persona: Exclude<DemoPersona, { id: 'administrator' }>,
    enabled: boolean,
  ): void {
    const verb = enabled ? 'Enable' : 'Revoke';
    this.confirmation
      .confirm({
        title: `${verb} ${persona.name}?`,
        message: enabled
          ? `${persona.name} will be available in the demo persona selectors again.`
          : `${persona.name} will be removed from the demo persona selectors. CRM records will not change.`,
        confirmLabel: verb,
      })
      .pipe(takeUntilDestroyed(this.scope))
      .subscribe((confirmed) => {
        if (!confirmed || this.store.setDemoGrant(persona.id, enabled, confirmed) !== 'saved')
          return;
        const update = `${persona.name} ${enabled ? 'enabled' : 'revoked'}`;
        if (this.store.status() === 'stored') this.feedback.success(update + '.');
        else this.feedback.warning(update + ' for this session only.');
      });
  }
}
