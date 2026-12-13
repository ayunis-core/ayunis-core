import { InferenceResponse } from 'src/domain/models/application/models/inference-response.model';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { UsageCollectionFailedError } from 'src/domain/usage/application/usage.errors';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import type { AdmitPaidCallCommand } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.command';
import type { RecordPaidCallCommand } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.command';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import {
  RecordingModelCaller,
  summaryBillingOf,
} from './recording-model-caller.service';

const BILLING = summaryBillingOf(
  '00000000-0000-0000-0000-0000000000a1',
  Attribution.user('00000000-0000-0000-0000-0000000000b2'),
);
const MODEL = new LanguageModel({
  name: 'mistral-large-latest',
  aliases: ['mistral-large-latest'],
  displayName: 'Mistral Large (Mistral)',
  provider: ModelProvider.MISTRAL,
  canStream: true,
  canUseTools: true,
  isReasoning: false,
  canVision: false,
  contextWindowSize: 128_000,
  isArchived: false,
  inputTokenCost: 2,
  outputTokenCost: 6,
});
const REPLY = new InferenceResponse(
  [{ type: 'text', text: '# Haushalt 2027' }],
  { inputTokens: 1200, outputTokens: 300 },
);

describe('RecordingModelCaller', () => {
  let steps: string[];
  let refusal: Error | undefined;
  let recordingFailure: Error | undefined;
  let admitted: AdmitPaidCallCommand[];
  let recorded: RecordPaidCallCommand<unknown>[];
  let caller: RecordingModelCaller;

  const summarize = () =>
    caller.call(MODEL, BILLING, 'Fasse die Sitzung zusammen.', 'Transkript');

  beforeEach(() => {
    steps = [];
    refusal = undefined;
    recordingFailure = undefined;
    admitted = [];
    recorded = [];
    caller = new RecordingModelCaller(
      {
        execute: async (command: AdmitPaidCallCommand) => {
          steps.push('admit');
          if (refusal) throw refusal;
          admitted.push(command);
        },
      } as never,
      {
        execute: async (command: RecordPaidCallCommand<unknown>) => {
          steps.push('record');
          if (recordingFailure) throw recordingFailure;
          recorded.push(command);
        },
      } as never,
      {
        execute: async () => {
          steps.push('inference');
          return REPLY;
        },
      } as never,
    );
  });

  it('admits the model call, makes it, then records the tokens it reported', async () => {
    await expect(summarize()).resolves.toBe(REPLY);

    expect(steps).toEqual(['admit', 'inference', 'record']);
    expect(admitted[0].billing).toBe(BILLING);
    expect(recorded[0]).toMatchObject({
      billing: BILLING,
      quantities: { inputTokens: 1200, outputTokens: 300 },
    });
  });

  it('makes no model call once the admission is refused', async () => {
    refusal = new CreditBudgetExceededError();

    await expect(summarize()).rejects.toBe(refusal);

    expect(steps).toEqual(['admit']);
  });

  it('does not hand out the reply while its usage is not recorded', async () => {
    recordingFailure = new UsageCollectionFailedError(
      'usage table unavailable',
    );

    await expect(summarize()).rejects.toBe(recordingFailure);

    expect(steps).toEqual(['admit', 'inference', 'record']);
  });
});
