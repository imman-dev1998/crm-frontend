import { computed, Service, signal } from '@angular/core';
import { demoPersona, type DemoPersonaId } from '../domain/demo-persona';

/** The preview is intentionally independent of the stored CRM dataset. */
@Service()
export class DemoSession {
  private readonly active = signal<DemoPersonaId | null>(null);
  private readonly createdContacts = signal<ReadonlySet<string>>(new Set());
  readonly id = this.active.asReadonly();
  readonly persona = computed(() => demoPersona(this.id()));
  readonly temporaryContacts = this.createdContacts.asReadonly();
  readonly administrator = computed(() => this.id() === 'administrator');
  readonly canEditSales = computed(() => !this.administrator() && this.id() !== 'relationship');
  readonly canManageSalespeople = computed(
    () => this.id() === null || this.id() === 'manager' || this.id() === 'team-lead',
  );
  readonly canManageSettings = computed(() => this.id() === null || this.administrator());
  readonly restrictedCrm = computed(
    () => !this.administrator() && this.id() !== null && this.id() !== 'manager',
  );
  readonly requiresActivityLink = computed(() => this.id() === 'relationship');
  readonly requiresScopedAssignee = computed(
    () => this.id() === 'representative' || this.id() === 'team-lead',
  );

  setPersona(id: DemoPersonaId | null): void {
    if (this.id() === id) return;
    this.createdContacts.set(new Set());
    this.active.set(id);
  }

  rememberCreatedContact(id: string): void {
    if (this.restrictedCrm()) {
      this.createdContacts.update((ids) => new Set([...ids, id]));
    }
  }

  forgetCreatedContact(id: string): void {
    this.createdContacts.update((ids) => new Set([...ids].filter((value) => value !== id)));
  }
}
