import type { UUID } from 'crypto';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { SegmentTranscription } from 'src/domain/transcriptions/application/ports/transcription.port';
import type { RecordingTranscript } from 'src/domain/transcriptions/domain/recording-transcript';
import { UsageCollectionFailedError } from 'src/domain/usage/application/usage.errors';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import type { AdmitPaidCallCommand } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.command';
import type { RecordPaidCallCommand } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.command';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import { BilledTranscriptionCaller } from './billed-transcription-caller.service';

const BILLING = {
  organizationId: '00000000-0000-0000-0000-0000000000a1' as UUID,
  attribution: Attribution.user('00000000-0000-0000-0000-0000000000b2'),
  category: UsageCategory.RECORDINGS,
};
const TRANSCRIPT: RecordingTranscript = {
  text: 'Die Sitzung ist eröffnet.',
  segments: [{ text: 'Die Sitzung ist eröffnet.', start: 0, end: 2.5 }],
};

describe('BilledTranscriptionCaller', () => {
  let steps: string[];
  let refusal: Error | undefined;
  let recordingFailure: Error | undefined;
  let admitted: AdmitPaidCallCommand[];
  let recorded: RecordPaidCallCommand<unknown>[];
  let caller: BilledTranscriptionCaller;

  const transcribe = async (): Promise<SegmentTranscription> => {
    steps.push('transcribe');
    return {
      transcript: TRANSCRIPT,
      usage: {
        provider: ModelProvider.MISTRAL,
        modelName: 'voxtral-mini-2602',
        seconds: 90,
      },
    };
  };

  beforeEach(() => {
    steps = [];
    refusal = undefined;
    recordingFailure = undefined;
    admitted = [];
    recorded = [];
    caller = new BilledTranscriptionCaller(
      {
        execute: async () => ({
          transcriptionEurPerMinute: 0.006,
          ocrEurPerPage: null,
        }),
      } as never,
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
    );
  });

  it('admits the transcription, makes it, then records the audio seconds it billed', async () => {
    await expect(caller.call(BILLING, transcribe)).resolves.toBe(TRANSCRIPT);

    expect(steps).toEqual(['admit', 'transcribe', 'record']);
    expect(admitted[0].billing).toBe(BILLING);
    expect(recorded[0]).toMatchObject({
      billing: BILLING,
      quantities: {
        providerModel: {
          provider: ModelProvider.MISTRAL,
          modelName: 'voxtral-mini-2602',
        },
        seconds: 90,
      },
    });
  });

  it('makes no transcription call once the admission is refused', async () => {
    refusal = new CreditBudgetExceededError();

    await expect(caller.call(BILLING, transcribe)).rejects.toBe(refusal);

    expect(steps).toEqual(['admit']);
  });

  it('does not hand out the transcript while its usage is not recorded', async () => {
    recordingFailure = new UsageCollectionFailedError(
      'usage table unavailable',
    );

    await expect(caller.call(BILLING, transcribe)).rejects.toBe(
      recordingFailure,
    );

    expect(steps).toEqual(['admit', 'transcribe', 'record']);
  });
});
