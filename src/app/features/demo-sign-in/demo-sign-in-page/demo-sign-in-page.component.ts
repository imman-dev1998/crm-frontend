import { afterNextRender, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { NavigationStart, Router, UrlTree } from '@angular/router';
import { filter, Subject, takeUntil, timer } from 'rxjs';
import { DEFAULT_WORKSPACE_PATH, DEMO_SIGN_IN_SUCCESS } from '../../../layout/workspace-navigation';
import { textValidator } from '../../../shared/record-form';

@Component({
  imports: [ReactiveFormsModule, MatButton, MatError, MatFormField, MatInput, MatLabel],
  host: { '(document:keydown.escape)': 'leave()' },
  selector: 'app-demo-sign-in-page',
  styleUrl: './demo-sign-in-page.component.scss',
  templateUrl: './demo-sign-in-page.component.html',
})
export class DemoSignInPageComponent {
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly email = viewChild.required<ElementRef<HTMLInputElement>>('email');
  private readonly origin: unknown = this.router.currentNavigation()?.extras.info;
  private readonly cancelled = new Subject<void>();
  private readonly navigationStarting = this.router.events.pipe(
    filter((event) => event instanceof NavigationStart),
  );
  private readonly untilDestroyed = takeUntilDestroyed();
  private leaving = false;

  protected readonly submitting = signal(false);
  protected readonly form = this.fb.group({
    email: this.fb.control('', textValidator('Email', 'email', true)),
    password: this.fb.control('', ({ value }) => (value.trim() ? null : { required: true })),
  });

  constructor() {
    afterNextRender(() => this.email().nativeElement.focus());
  }

  protected submit(): void {
    // The loading button stays focusable; guard both button and implicit form submissions.
    if (this.submitting() || this.leaving) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    timer(600)
      .pipe(takeUntil(this.cancelled), takeUntil(this.navigationStarting), this.untilDestroyed)
      .subscribe(() => this.leave(true));
  }

  protected leave(signedIn = false): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cancelled.next();
    const destination =
      !signedIn && this.origin instanceof UrlTree ? this.origin : '/' + DEFAULT_WORKSPACE_PATH;
    void this.router.navigateByUrl(destination, {
      replaceUrl: true,
      info: signedIn ? DEMO_SIGN_IN_SUCCESS : undefined,
    });
  }
}
