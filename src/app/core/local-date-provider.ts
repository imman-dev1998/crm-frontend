import { DestroyRef, InjectionToken, Service, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { toLocalDate } from '../domain/local-date';

export const CRM_CLOCK = new InjectionToken<() => Date>('CRM clock', {
  factory: () => () => new Date(),
});

@Service()
export class LocalDateProvider {
  private readonly clock = inject(CRM_CLOCK);
  private readonly browser = inject(DOCUMENT).defaultView;
  private readonly date = signal(toLocalDate(this.clock()));
  readonly today = this.date.asReadonly();
  private timer: number | undefined;

  constructor() {
    this.refresh();
    // A backgrounded tab may miss the midnight timer; refresh when it regains focus.
    this.browser?.addEventListener('focus', this.refresh);
    inject(DestroyRef).onDestroy(() => {
      this.browser?.removeEventListener('focus', this.refresh);
      this.browser?.clearTimeout(this.timer);
    });
  }

  now(): Date {
    return this.clock();
  }

  private readonly refresh = () => {
    const now = this.clock();
    this.date.set(toLocalDate(now));
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    this.browser?.clearTimeout(this.timer);
    this.timer = this.browser?.setTimeout(this.refresh, midnight.getTime() - now.getTime());
  };
}
