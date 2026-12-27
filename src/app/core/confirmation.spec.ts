import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MAT_DIALOG_DEFAULT_OPTIONS } from '@angular/material/dialog';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { firstValueFrom } from 'rxjs';
import { Confirmation } from './confirmation';

@Component({ template: '<button type="button">Open confirmation</button>' })
class ConfirmationTestHost {}

describe('Confirmation', () => {
  async function openConfirmation() {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: MAT_DIALOG_DEFAULT_OPTIONS,
          useValue: { enterAnimationDuration: 0, exitAnimationDuration: 0 },
        },
      ],
    });
    const fixture = TestBed.createComponent(ConfirmationTestHost);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const trigger = host.querySelector('button')!;
    trigger.focus();

    const result = firstValueFrom(
      TestBed.inject(Confirmation).confirm({
        title: 'Continue?',
        message: 'Review this choice before continuing.',
        confirmLabel: 'Continue',
      }),
    );
    const loader = TestbedHarnessEnvironment.documentRootLoader(fixture);
    const dialog = await loader.getHarness(MatDialogHarness);

    return { dialog, result, trigger };
  }

  it('labels and describes the modal, initially focuses Cancel, and restores focus after confirmation', async () => {
    const { dialog, result, trigger } = await openConfirmation();

    expect(await dialog.getRole()).toBe('alertdialog');
    expect(document.getElementById((await dialog.getAriaLabelledby())!)?.textContent?.trim()).toBe(
      'Continue?',
    );
    expect(document.getElementById((await dialog.getAriaDescribedby())!)?.textContent?.trim()).toBe(
      'Review this choice before continuing.',
    );
    expect(document.activeElement?.textContent?.trim()).toBe('Cancel');

    await (await dialog.getHarness(MatButtonHarness.with({ text: 'Continue' }))).click();

    await expect(result).resolves.toBe(true);
    expect(document.activeElement).toBe(trigger);
  });

  it('returns false for Cancel', async () => {
    const { dialog, result } = await openConfirmation();

    await (await dialog.getHarness(MatButtonHarness.with({ text: 'Cancel' }))).click();

    await expect(result).resolves.toBe(false);
  });

  it('returns false and restores focus when dismissed with Escape', async () => {
    const { dialog, result, trigger } = await openConfirmation();

    await dialog.close();

    await expect(result).resolves.toBe(false);
    expect(document.activeElement).toBe(trigger);
  });
});
