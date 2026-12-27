import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { vi } from 'vitest';
import { Feedback } from './feedback';

describe('Feedback', () => {
  const open = vi.fn<MatSnackBar['open']>();

  beforeEach(() => {
    open.mockClear();
    TestBed.configureTestingModule({ providers: [{ provide: MatSnackBar, useValue: { open } }] });
  });

  it('announces success politely and clears it without requiring an action', () => {
    TestBed.inject(Feedback).success('Changes saved.');

    expect(open).toHaveBeenCalledWith('Changes saved.', '', {
      panelClass: 'crm-feedback-success',
      politeness: 'polite',
      duration: 5000,
    });
  });

  it('announces errors assertively and leaves them visible until dismissed or replaced', () => {
    TestBed.inject(Feedback).error('Changes could not be saved.');

    expect(open).toHaveBeenCalledWith('Changes could not be saved.', 'Dismiss', {
      panelClass: 'crm-feedback-error',
      politeness: 'assertive',
      duration: 0,
    });
  });
});
