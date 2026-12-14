import { ConfigService } from '@nestjs/config';
import { mkdir, writeFile, rm } from 'fs/promises';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { TranscribeRecordingUseCase } from './transcribe-recording.use-case';
import { TranscribeCommand } from 'src/domain/transcriptions/application/use-cases/transcribe/transcribe.command';
import { BilledTranscriptionCaller } from 'src/domain/transcriptions/application/services/billed-transcription-caller.service';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import type { CollectCriticalUsageUseCase } from 'src/domain/usage/application/use-cases/collect-critical-usage/collect-critical-usage.use-case';
import { CollectUsageCommand } from 'src/domain/usage/application/use-cases/collect-usage/collect-usage.command';
import { AudioConsumption } from 'src/domain/usage/domain/consumptions/audio-consumption';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import type { GetConsumptionPricesUseCase } from 'src/iam/platform-config/application/use-cases/get-consumption-prices/get-consumption-prices.use-case';
import type { ApiKeyCreditLimitGuardService } from 'src/iam/quotas/application/services/api-key-credit-limit-guard.service';
import type { CreditBudgetGuardService } from 'src/iam/quotas/application/services/credit-budget-guard.service';
import type { CreditLimitGuardService } from 'src/iam/quotas/application/services/credit-limit-guard.service';
import type { TrialCreditGuardService } from 'src/iam/quotas/application/services/trial-credit-guard.service';
import { InferenceAdmissionGuard } from 'src/iam/quotas/application/services/inference-admission-guard.service';
import { PaidCallBilling } from 'src/iam/quotas/application/services/paid-call-billing.service';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { RecordPaidCallUseCase } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.use-case';
import type { CheckQuotaUseCase } from 'src/iam/quotas/application/use-cases/check-quota/check-quota.use-case';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';

describe('uploaded recording transcription', () => {
  const directory = join(
    process.cwd(),
    'uploads',
    `recording-test-${randomUUID()}`,
  );
  const cache = new Map<string, string>();
  let active: boolean;
  let requests: number;
  let failSecond: boolean;
  let reportedSeconds: number | null;
  let price: number | null;
  let budgetExhausted: boolean;
  let collected: CollectUsageCommand[];
  const orgId = '604a15e4-563b-44f9-bef6-a67ba9b5c05f';
  const uploaderId = randomUUID();
  const billing: Billing = {
    organizationId: orgId,
    attribution: Attribution.user(uploaderId),
    category: UsageCategory.RECORDINGS,
  };
  const context = {
    read: async (key: string) => cache.get(key),
    write: async (key: string, value: string) => {
      cache.set(key, value);
    },
    isActive: async () => active,
    progress: () => Promise.resolve(),
  };

  function useCase(config = new ConfigService()) {
    const segmenter = {
      split: async function* () {
        for (let index = 0; index < 2; index++)
          yield {
            path: join(directory, `${index}.wav`),
            start: index * 600,
            duration: 600,
            mimeType: 'audio/wav',
            fileName: `${index}.wav`,
          };
      },
    };
    const provider = {
      transcribeSegment: async () => {
        requests++;
        if (requests === 2 && failSecond) throw new Error('provider timeout');
        return {
          transcript: {
            text: 'Council decision.',
            segments: [{ text: 'Council decision.', start: 1.25, end: 3.5 }],
          },
          usage: {
            provider: ModelProvider.MISTRAL,
            modelName: 'voxtral-mini-2602',
            seconds: reportedSeconds,
          },
        };
      },
    };
    return new TranscribeRecordingUseCase(
      segmenter,
      provider as never,
      billedCaller(),
      { get: () => orgId } as never,
      config,
    );
  }

  // The real admission policy, over an org budget that is either exhausted
  // or not.
  function billedCaller() {
    const admission = new InferenceAdmissionGuard(
      {} as CheckQuotaUseCase,
      {
        ensureBudgetAvailable: async () => {
          if (budgetExhausted) throw new CreditBudgetExceededError();
          return { monetaryLimitsApply: true };
        },
      } as unknown as CreditBudgetGuardService,
      {
        ensureWithinLimits: () => Promise.resolve(),
      } as unknown as CreditLimitGuardService,
      {} as ApiKeyCreditLimitGuardService,
      {} as TrialCreditGuardService,
    );
    const paidCalls = new PaidCallBilling(admission, {
      execute: async (usage: CollectUsageCommand) => {
        collected.push(usage);
      },
    } as unknown as CollectCriticalUsageUseCase);
    return new BilledTranscriptionCaller(
      {
        execute: async () => ({
          transcriptionEurPerMinute: price,
          ocrEurPerPage: null,
        }),
      } as unknown as GetConsumptionPricesUseCase,
      new AdmitPaidCallUseCase(paidCalls),
      new RecordPaidCallUseCase(paidCalls),
    );
  }

  const audioUsage = (eurPerMinute: number | null) =>
    new CollectUsageCommand({
      organizationId: orgId,
      attribution: Attribution.user(uploaderId),
      category: UsageCategory.RECORDINGS,
      consumption: new AudioConsumption({
        providerModel: new ProviderModel(
          ModelProvider.MISTRAL,
          'voxtral-mini-2602',
        ),
        seconds: 598.5,
        eurPerMinute,
      }),
    });

  const command = (billed?: Billing) =>
    new TranscribeCommand({
      file: Buffer.from('meeting recording'),
      fileName: 'meeting.mp3',
      mimeType: 'audio/mpeg',
      processingContext: context,
      billing: billed,
    });

  beforeAll(async () => {
    await mkdir(directory, { recursive: true });
    await Promise.all(
      [0, 1].map((i) => writeFile(join(directory, `${i}.wav`), 'audio bytes')),
    );
  });
  afterAll(async () => {
    await rm(directory, { recursive: true, force: true });
  });
  beforeEach(() => {
    cache.clear();
    active = true;
    requests = 0;
    failSecond = false;
    reportedSeconds = 598.5;
    price = 0.006;
    budgetExhausted = false;
    collected = [];
  });

  it('accepts a segment budget above the dictation cap so long recordings stay whole', async () => {
    const whole = useCase(
      new ConfigService({
        transcription: {
          segmentBytes: 48 * 1024 * 1024,
          segmentSeconds: 10_800,
        },
      }),
    );

    await expect(whole.execute(command())).resolves.toMatchObject({
      text: expect.stringContaining('Council decision.'),
    });
  });

  it('reports each transcribed part as a completed part', async () => {
    const reported: unknown[][] = [];
    const counted = new TranscribeCommand({
      file: Buffer.from('meeting recording'),
      fileName: 'meeting.mp3',
      mimeType: 'audio/mpeg',
      processingContext: {
        ...context,
        progress: async (...args: unknown[]) => {
          reported.push(args);
        },
      },
    });

    await useCase().execute(counted);

    expect(reported).toEqual([
      [1, 'parts'],
      [2, 'parts'],
    ]);
  });

  it('rejects a recording above the configured upload cap', async () => {
    const capped = useCase(
      new ConfigService({ transcription: { maxUploadBytes: 4 } }),
    );

    await expect(capped.execute(command())).rejects.toMatchObject({
      code: 'INVALID_AUDIO_FILE',
      message: expect.stringContaining('exceeds maximum allowed size'),
    });
    expect(requests).toBe(0);
  });

  it('transcribes a recording handed over as a file on disk', async () => {
    const onDisk = new TranscribeCommand({
      file: Buffer.alloc(0),
      recording: { path: join(directory, '0.wav'), size: 10, sha256: 'ab' },
      fileName: 'meeting.wav',
      mimeType: 'audio/wav',
      processingContext: context,
    });

    await expect(useCase().execute(onDisk)).resolves.toMatchObject({
      text: expect.stringContaining('Council decision.'),
    });
    expect(requests).toBe(2);
  });

  it('adds original recording offsets to provider timestamps', async () => {
    const { text, segments } = await useCase().execute(command());
    expect(text).toContain('[00:00:01.250 - 00:00:03.500] Council decision.');
    expect(text).toContain('[00:10:01.250 - 00:10:03.500] Council decision.');
    expect(segments).toEqual([
      { text: 'Council decision.', start: 1.25, end: 3.5 },
      { text: 'Council decision.', start: 601.25, end: 603.5 },
    ]);
  });

  it('resumes after a failed request without repeating completed transcription', async () => {
    failSecond = true;
    await expect(useCase().execute(command())).rejects.toThrow();
    failSecond = false;
    expect((await useCase().execute(command())).text).toContain('00:10:01.250');
    expect(requests).toBe(3);
  });

  it('bills every provider call as the audio seconds it reported, at the current price, to the billed user and category', async () => {
    await useCase().execute(command(billing));

    expect(collected).toEqual([audioUsage(0.006), audioUsage(0.006)]);
  });

  it('does not bill again a part whose result a failed attempt already saved', async () => {
    failSecond = true;
    await expect(useCase().execute(command(billing))).rejects.toThrow();
    failSecond = false;
    await useCase().execute(command(billing));

    expect(requests).toBe(3);
    expect(collected).toHaveLength(2);
  });

  it('makes no provider call once the budget is exhausted', async () => {
    budgetExhausted = true;

    await expect(useCase().execute(command(billing))).rejects.toBeInstanceOf(
      CreditBudgetExceededError,
    );
    expect(requests).toBe(0);
    expect(collected).toEqual([]);
  });

  it('records transcription without a price uncharged and never refuses it for the budget', async () => {
    price = null;
    budgetExhausted = true;

    await useCase().execute(command(billing));

    expect(collected).toEqual([audioUsage(null), audioUsage(null)]);
  });

  it('hands out and saves no result of a paid call that reported no audio seconds', async () => {
    reportedSeconds = null;

    await expect(useCase().execute(command(billing))).rejects.toMatchObject({
      code: 'TRANSCRIPTION_FAILED',
    });
    expect(cache.size).toBe(0);
    expect(collected).toEqual([]);
  });

  it('refuses processing after cancellation or deletion', async () => {
    active = false;
    await expect(useCase().execute(command())).rejects.toThrow(
      'no longer active',
    );
    expect(requests).toBe(0);
  });
});
