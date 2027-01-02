import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Feedback } from '../../core/feedback';
import { LocalDateProvider } from '../../core/local-date-provider';
import {
  ASSISTANT_MODES,
  type AssistantMessage,
  type AssistantMode,
  type CrmData,
  type Opportunity,
} from '../../domain/crm';
import { isOpenOpportunity } from '../../domain/crm-rules';
import { formatAmount } from '../../domain/money';
import { TEXT_LIMITS } from '../../domain/validation';
import { openScopedDialog, recordDialog } from '../../shared/record-form';
import { CrmStore } from '../../state/crm-store';
import { injectActivityActions } from '../activities/activity-actions';
import { injectCommunicationActions } from '../inbox/communication-actions';
import {
  ASSISTANT_ACTIONS,
  type AssistantAction,
  type OpportunityIntent,
  dueReply,
  genericFollowUp,
  isAssistantAction,
  leadsReply,
  matchRequest,
  opportunityReply,
  reply,
} from './assistant-intents';

const MODE_INFO = {
  ai: {
    label: 'AI Assist',
    description: 'Ask about local CRM records or prepare a follow-up for review.',
  },
  guided: {
    label: 'Guided',
    description: 'Choose a CRM task. Nothing is saved until you confirm.',
  },
  human: { label: 'Human', description: 'Prepare a local Inbox request. No one is notified.' },
} satisfies Record<AssistantMode, { label: string; description: string }>;

interface OpportunityChoice {
  readonly intent: OpportunityIntent;
  readonly ids: readonly string[];
}

@Component({
  selector: 'app-assistant-panel',
  imports: [MatButton, ReactiveFormsModule],
  templateUrl: './assistant-panel.html',
  styleUrl: './assistant-panel.scss',
})
export class AssistantPanel {
  readonly visible = input.required<boolean>();
  readonly navigated = output<void>();
  private readonly store = inject(CrmStore);
  private readonly dates = inject(LocalDateProvider);
  private readonly router = inject(Router);
  private readonly scope = inject(DestroyRef);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly feedback = inject(Feedback);
  private readonly activities = injectActivityActions();
  private readonly communications = injectCommunicationActions();
  private readonly log = viewChild<ElementRef<HTMLElement>>('log');
  private readonly choiceInput = viewChild<ElementRef<HTMLSelectElement>>('choiceInput');
  private readonly messageInput = viewChild<ElementRef<HTMLTextAreaElement>>('messageInput');
  private openingDialog = false;

  protected readonly history = computed(() => this.store.data()?.assistant);
  protected readonly modes = ASSISTANT_MODES;
  protected readonly modeInfo = MODE_INFO;
  protected readonly labels = ASSISTANT_ACTIONS;
  protected readonly guidedActions = [
    'newContact',
    'newLead',
    'schedule',
    'activities',
    'pipeline',
  ] as const;
  protected readonly isAction = isAssistantAction;
  protected readonly messageLimit = TEXT_LIMITS.message;
  protected readonly composer = new FormControl('', {
    nonNullable: true,
    validators: [Validators.maxLength(this.messageLimit)],
  });
  private readonly choice = linkedSignal<
    readonly AssistantMessage[] | undefined,
    OpportunityChoice | null
  >({
    source: () => this.history()?.messages,
    computation: () => null,
  });
  protected readonly candidates = computed(() => {
    const choice = this.choice();
    const data = this.store.data();
    return choice && data
      ? data.opportunities
          .filter(({ id }) => choice.ids.includes(id))
          .map((record) => ({
            ...record,
            company: data.contacts.find(({ id }) => id === record.contactId)?.company,
          }))
      : [];
  });

  constructor() {
    afterRenderEffect({
      write: () => {
        const messages = this.history()?.messages;
        const log = this.log()?.nativeElement;
        if (
          this.visible() &&
          messages?.length &&
          log &&
          !log.contains(log.ownerDocument.activeElement)
        ) {
          log.scrollTop = log.scrollHeight;
        }
      },
    });
    afterRenderEffect({
      write: () => this.choiceInput()?.nativeElement.focus(),
    });
  }

  protected setMode(mode: AssistantMode) {
    if (this.store.setAssistantMode(mode) === 'saved') {
      this.choice.set(null);
      this.composer.reset();
    }
  }

  protected onComposerKeydown(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    if (!event.repeat) void this.submit();
  }

  protected async submit() {
    const data = this.store.data();
    const text = this.composer.value.trim();
    if (
      !data ||
      !text ||
      this.composer.invalid ||
      data.assistant.mode === 'guided' ||
      this.openingDialog
    )
      return;
    const user: AssistantMessage = { role: 'user', text };
    this.composer.reset();
    const request =
      data.assistant.mode === 'human' ? { action: 'handoff' as const } : matchRequest(text, data);
    if (!request) {
      this.append(
        [user],
        reply(
          'I can help with supported CRM questions and tasks using local records.',
          'attention',
          'forecast',
          'leads',
          'guided',
          'handoff',
        ),
      );
    } else if ('action' in request) {
      await this.run(request.action, [user], text);
    } else if (
      request.matches.length > 1 ||
      request.matches.some(
        (record) => !isOpenOpportunity(record) && request.opportunity === 'draft',
      )
    ) {
      this.append([user], reply('Choose the opportunity you want to use.'));
      this.choice.set({ intent: request.opportunity, ids: request.matches.map(({ id }) => id) });
    } else if (request.matches[0]) {
      await this.useOpportunity(request.opportunity, data, request.matches[0], [user]);
    } else if (!request.specific) {
      await this.run('draft', [user]);
    } else {
      this.append(
        [user],
        reply('No opportunity matched. Try the company name or opportunity title.'),
      );
    }
  }

  protected async choose(event: SubmitEvent, id: string) {
    event.preventDefault();
    const choice = this.choice();
    const data = this.store.data();
    const record = data?.opportunities.find((candidate) => candidate.id === id);
    if (!choice?.ids.includes(id) || !data || !record) return;
    this.choice.set(null);
    this.messageInput()?.nativeElement.focus();
    await this.useOpportunity(choice.intent, data, record, []);
  }

  protected async run(
    action: AssistantAction,
    messages: readonly AssistantMessage[] = [],
    text = '',
  ) {
    const data = this.store.data();
    if (!data || this.openingDialog) return;
    switch (action) {
      case 'attention':
        this.append(messages, dueReply(data, this.store.due(), this.dates.today()));
        break;
      case 'forecast': {
        const metrics = this.store.metrics();
        if (!metrics) return;
        this.append(
          messages,
          reply(
            [
              'Current CRM snapshot:',
              `• Open opportunities: ${metrics.openCount}`,
              `• Open value: ${formatAmount(metrics.openValueMinor, data.currency)}`,
              `• Probability-weighted forecast: ${formatAmount(metrics.forecastMinor, data.currency)}`,
              `• Won estimated value: ${formatAmount(metrics.wonValueMinor, data.currency)}`,
              '',
              'These figures do not represent invoices or collected revenue.',
            ].join('\n'),
            'pipeline',
            'attention',
          ),
        );
        break;
      }
      case 'leads':
        this.append(messages, leadsReply(data));
        break;
      case 'draft': {
        const record = genericFollowUp(data.opportunities, this.store.due());
        if (record) await this.useOpportunity('draft', data, record, messages);
        else
          this.append(
            messages,
            reply('There is no open opportunity to draft a follow-up for.', 'newLead'),
          );
        break;
      }
      case 'guided':
        this.setMode('guided');
        break;
      case 'pipeline':
      case 'activities':
      case 'inbox': {
        const info = action === 'activities' ? 'pending-activities' : undefined;
        const path = '/' + action;
        if ((await this.router.navigateByUrl(path, { info })) || this.router.url === path) {
          this.navigated.emit();
        }
        break;
      }
      default:
        this.store.appendAssistantMessages(messages);
        await this.openReview(action, text);
    }
  }

  private async useOpportunity(
    intent: OpportunityIntent,
    data: CrmData,
    record: Opportunity,
    messages: readonly AssistantMessage[],
  ) {
    if (intent === 'details') {
      this.append(messages, opportunityReply(data, record));
      return;
    }
    const contact = data.contacts.find(({ id }) => id === record.contactId);
    const owner = data.salespeople.find(({ id }) => id === record.ownerId);
    this.store.appendAssistantMessages([
      ...messages,
      reply(
        `Prepared a follow-up for ${record.title}. Review it before logging. No email is sent.`,
      ),
    ]);
    await this.openOnce(() =>
      this.communications.log(record.id, {
        type: 'Email',
        subject: 'Follow-up: ' + record.title,
        body: `Hi ${contact?.name.split(' ')[0] || 'there'},\n\nI wanted to follow up on ${record.title}. Please let me know if you have questions or would like to discuss next steps.\n\nBest regards${owner ? ',\n' + owner.name : ''}`,
      }),
    );
  }

  private append(messages: readonly AssistantMessage[], response: AssistantMessage) {
    if (!messages.length && !this.choice()) this.messageInput()?.nativeElement.focus();
    this.store.appendAssistantMessages([...messages, response]);
  }

  private async openReview(
    action: 'schedule' | 'newContact' | 'newLead' | 'handoff',
    text: string,
  ) {
    await this.openOnce(async () => {
      switch (action) {
        case 'schedule':
          await this.activities.edit({});
          break;
        case 'newContact': {
          const { ContactFormDialog } = await import('../contacts/contact-form-dialog');
          if (this.scope.destroyed) return;
          openScopedDialog(
            this.scope,
            this.dialog.open(ContactFormDialog, {
              ...recordDialog,
              data: null,
              autoFocus: 'input',
            }),
          );
          break;
        }
        case 'newLead': {
          const { SalesRecordActions } = await import('../sales-records/sales-record-actions');
          if (this.scope.destroyed) return;
          openScopedDialog(
            this.scope,
            this.injector.get(SalesRecordActions).open({ kind: 'lead' }),
          );
          break;
        }
        case 'handoff': {
          const { HandoffFormDialog } = await import('./handoff-form-dialog');
          if (this.scope.destroyed) return;
          const ref = openScopedDialog(
            this.scope,
            this.dialog.open<InstanceType<typeof HandoffFormDialog>, string, boolean>(
              HandoffFormDialog,
              {
                ...recordDialog,
                data: text,
                autoFocus: 'input',
                delayFocusTrap: false,
              },
            ),
          );
          const saved = await firstValueFrom(ref.afterClosed());
          if (saved && !this.scope.destroyed) {
            this.append(
              [],
              reply('Your local handoff is ready to review or resolve in Inbox.', 'inbox'),
            );
          }
        }
      }
    });
  }

  private async openOnce(open: () => Promise<unknown>) {
    if (this.openingDialog || this.dialog.openDialogs.length) return;
    this.openingDialog = true;
    try {
      await open();
    } catch {
      this.feedback.error('Unable to open the review form.');
    } finally {
      this.openingDialog = false;
    }
  }
}
