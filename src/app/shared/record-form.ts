import { DOCUMENT } from '@angular/common';
import { DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, PristineChangeEvent, ValidatorFn } from '@angular/forms';
import { MatDialog, MatDialogRef, MatDialogState } from '@angular/material/dialog';
import { filter, merge, of, shareReplay, tap, type Observable } from 'rxjs';
import { Confirmation } from '../core/confirmation';
import { hasDuplicateEmail, textIssue, TEXT_LIMITS } from '../domain/validation';

export const recordDialog = {
  width: '620px',
  maxWidth: '96vw',
  maxHeight: '94dvh',
  panelClass: 'crm-record-dialog',
  closeOnNavigation: false,
};

const routeDismissals = new WeakMap<object, () => Observable<boolean>>();

/** Keep nested record dialogs open on cancelled navigation, but not after their owner is gone. */
export function openScopedDialog<T, R>(scope: DestroyRef, ref: MatDialogRef<T, R>) {
  const unregister = scope.onDestroy(() => ref.close());
  ref.afterClosed().subscribe(unregister);
  return ref;
}

export function canCloseRecordDraft(dialog: MatDialog) {
  const draft = dialog.openDialogs.find(
    (ref) => ref.getState() === MatDialogState.OPEN && routeDismissals.has(ref),
  );
  return (draft && routeDismissals.get(draft)?.()) ?? true;
}

export function textValidator(
  label: string,
  category: keyof typeof TEXT_LIMITS,
  required = false,
): ValidatorFn {
  return ({ value }) => {
    const issue = textIssue(value, category, required);
    if (!issue) return null;
    const messages = {
      required: label + ' is required.',
      format: 'Enter a valid ' + label.toLowerCase() + '.',
      'too-long': label + ' must not exceed ' + TEXT_LIMITS[category] + ' characters.',
    };
    return { message: messages[issue] };
  };
}

export function emailValidator(
  id: string,
  records: () => readonly { id: string; email: string }[],
  required: boolean,
): ValidatorFn {
  const validate = textValidator('Email', 'email', required);
  return (control) =>
    validate(control) ??
    (hasDuplicateEmail({ id, email: control.value }, records())
      ? { message: 'This email is already in use.' }
      : null);
}

/** Share one in-flight discard decision across dialog dismissal and router navigation. */
export function injectDraftGuard(form: AbstractControl) {
  const ref = inject(MatDialogRef);
  const confirmation = inject(Confirmation);
  const destroyRef = inject(DestroyRef);
  const browser = inject(DOCUMENT).defaultView;
  ref.disableClose = true;
  let pending: Observable<boolean> | undefined;
  function requestClose() {
    if (ref.getState() !== MatDialogState.OPEN) return of(true);
    if (!form.dirty) {
      ref.close();
      return of(true);
    }
    pending ??= confirmation
      .confirm(
        {
          title: 'Discard changes?',
          message: 'Your unsaved changes will be lost.',
          confirmLabel: 'Discard',
        },
        { closeOnNavigation: false },
      )
      .pipe(
        takeUntilDestroyed(destroyRef),
        tap((discard) => {
          pending = undefined;
          if (discard) ref.close();
        }),
        shareReplay(1),
      );
    return pending;
  }

  // For a dirty draft, request a native warning on reload or tab close; the browser decides whether to show it.
  function warnBeforeUnload(event: BeforeUnloadEvent) {
    event.preventDefault();
    event.returnValue = true;
  }
  function cleanup() {
    routeDismissals.delete(ref);
    browser?.removeEventListener('beforeunload', warnBeforeUnload);
  }
  routeDismissals.set(ref, requestClose);
  ref.beforeClosed().subscribe(cleanup);
  destroyRef.onDestroy(cleanup);
  form.events
    .pipe(
      filter((event) => event instanceof PristineChangeEvent),
      takeUntilDestroyed(destroyRef),
    )
    .subscribe(({ pristine }) => {
      if (!pristine && ref.getState() === MatDialogState.OPEN) {
        browser?.addEventListener('beforeunload', warnBeforeUnload);
      } else {
        browser?.removeEventListener('beforeunload', warnBeforeUnload);
      }
    });

  function cancel() {
    if (!pending) requestClose().pipe(takeUntilDestroyed(destroyRef)).subscribe();
  }
  merge(
    ref.backdropClick(),
    ref.keydownEvents().pipe(filter((event) => event.key === 'Escape' && !event.defaultPrevented)),
  )
    .pipe(takeUntilDestroyed(destroyRef))
    .subscribe(cancel);
  return cancel;
}
