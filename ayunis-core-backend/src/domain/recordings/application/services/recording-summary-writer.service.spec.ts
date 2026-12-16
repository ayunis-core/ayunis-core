import type { TextContent } from '@ayunis/inference';
import { randomUUID } from 'crypto';
import type { CountTokensCommand } from 'src/common/token-counter/application/use-cases/count-tokens/count-tokens.command';
import type { CountTokensUseCase } from 'src/common/token-counter/application/use-cases/count-tokens/count-tokens.use-case';
import { InferenceResponse } from 'src/domain/models/application/models/inference-response.model';
import { InferenceFailedError } from 'src/domain/models/application/models.errors';
import type { GetInferenceCommand } from 'src/domain/models/application/use-cases/get-inference/get-inference.command';
import type { GetInferenceUseCase } from 'src/domain/models/application/use-cases/get-inference/get-inference.use-case';
import type { ResolveRecordingSummaryModelUseCase } from 'src/domain/models/application/use-cases/resolve-recording-summary-model/resolve-recording-summary-model.use-case';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import {
  RecordingSummaryGenerationFailedError,
  RecordingTranscriptTooLongError,
} from 'src/domain/recordings/application/recordings.errors';
import { TeamRecording } from 'src/domain/recordings/domain/team-recording.entity';
import type { GetSourceTranscriptSegmentsUseCase } from 'src/domain/sources/application/use-cases/get-source-transcript-segments/get-source-transcript-segments.use-case';
import type { TranscriptSegment } from 'src/domain/transcriptions/domain/recording-transcript';
import { CollectUsageCommand } from 'src/domain/usage/application/use-cases/collect-usage/collect-usage.command';
import { TokenConsumption } from 'src/domain/usage/domain/consumptions/token-consumption';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import type { CollectCriticalUsageUseCase } from 'src/domain/usage/application/use-cases/collect-critical-usage/collect-critical-usage.use-case';
import { ProviderServerError } from 'src/common/errors/provider.errors';
import { RECORDING_SPEAKER_SUGGESTION_INSTRUCTIONS } from 'src/domain/recordings/application/models/recording-speaker-suggestion-prompt.model';
import {
  recordingSummaryInput,
  recordingSummaryInstructions,
} from 'src/domain/recordings/application/models/recording-summary-prompt.model';
import { BUILT_IN_RECORDING_TEMPLATE } from 'src/domain/recording-templates/domain/built-in-recording-template';
import {
  formatTurn,
  toTranscriptTurns,
} from 'src/domain/transcriptions/domain/transcript-turns';
import { PaidCallBilling } from 'src/iam/quotas/application/services/paid-call-billing.service';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { RecordPaidCallUseCase } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.use-case';
import { RecordingModelCaller } from './recording-model-caller.service';
import { RecordingSpeakerSuggester } from './recording-speaker-suggester.service';
import type { InferencePrincipal } from 'src/iam/quotas/application/models/inference-principal.model';
import type { InferenceAdmissionGuard } from 'src/iam/quotas/application/services/inference-admission-guard.service';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import {
  RecordingSummaryWriter,
  SUMMARY_OUTPUT_TOKENS,
} from './recording-summary-writer.service';

const RECORDING_SUMMARY_INSTRUCTIONS = recordingSummaryInstructions(
  BUILT_IN_RECORDING_TEMPLATE.instructions,
);

describe(RecordingSummaryWriter.name, () => {
  const orgId = randomUUID();
  const billedUserId = randomUUID();
  const audioSourceId = randomUUID();
  const recording = new TeamRecording({
    name: 'Council meeting',
    orgId,
    teamId: randomUUID(),
    createdByUserId: randomUUID(),
  });
  const segments: TranscriptSegment[] = [
    {
      text: 'My name is Anna Weber. We adopt the budget.',
      start: 0,
      end: 2,
      speakerId: 'speaker_0',
    },
    { text: 'Agreed.', start: 2, end: 3, speakerId: 'speaker_1' },
  ];

  function model(contextWindowSize = 128_000) {
    return new LanguageModel({
      name: 'mistral-large-latest',
      aliases: ['mistral-large-latest'],
      displayName: 'Mistral Large (Mistral)',
      provider: ModelProvider.MISTRAL,
      canStream: true,
      canUseTools: true,
      isReasoning: false,
      canVision: false,
      contextWindowSize,
      isArchived: false,
      inputTokenCost: 2,
      outputTokenCost: 6,
    });
  }

  interface Reply {
    text?: string;
    error?: Error;
    finishReason?: NonNullable<InferenceResponse['finishReason']>;
  }

  function setup(
    options: {
      contextWindowSize?: number;
      usage?: InferenceResponse['meta'];
      admission?: Error;
      suggestion?: Reply;
      summary?: Reply;
    } = {},
  ) {
    const summaryModel = model(options.contextWindowSize);
    const admitted: InferencePrincipal[] = [];
    const admission = {
      ensureCreditsAvailable: (principal: InferencePrincipal) => {
        admitted.push(principal);
        return options.admission
          ? Promise.reject(options.admission)
          : Promise.resolve();
      },
    };
    const inferences: GetInferenceCommand[] = [];
    const getInference = {
      execute: async (command: GetInferenceCommand) => {
        inferences.push(command);
        const reply =
          command.instructions === RECORDING_SPEAKER_SUGGESTION_INSTRUCTIONS
            ? {
                text: '{"1": "Anna Weber", "2": null}',
                ...options.suggestion,
              }
            : {
                text: '# Budget 2027\n\n## Subject\n\nBudget 2027',
                ...options.summary,
              };
        if (reply.error) throw reply.error;
        const response = new InferenceResponse(
          [{ type: 'text', text: reply.text }],
          options.usage ?? { inputTokens: 1200, outputTokens: 300 },
          reply.finishReason,
        );
        await command.onUsage?.(response.meta);
        // As GetInferenceUseCase: a cut-off reply is billed, then refused
        // unless the caller accepts it.
        if (
          response.finishReason === 'length' &&
          !command.acceptTokenLimitCompletion
        ) {
          throw new InferenceFailedError('truncated');
        }
        return response;
      },
    };
    const collectUsage = {
      execute: jest.fn().mockResolvedValue(undefined),
    };
    const paidCalls = new PaidCallBilling(
      admission as unknown as InferenceAdmissionGuard,
      collectUsage as unknown as CollectCriticalUsageUseCase,
    );
    const modelCaller = new RecordingModelCaller(
      new AdmitPaidCallUseCase(paidCalls),
      new RecordPaidCallUseCase(paidCalls),
      getInference as unknown as GetInferenceUseCase,
    );
    const writer = new RecordingSummaryWriter(
      {
        execute: () =>
          Promise.resolve(
            new PermittedLanguageModel({ model: summaryModel, orgId }),
          ),
      } as unknown as ResolveRecordingSummaryModelUseCase,
      {
        execute: () => Promise.resolve(segments),
      } as unknown as GetSourceTranscriptSegmentsUseCase,
      {
        // One token per character keeps the arithmetic visible.
        execute: (command: CountTokensCommand) => command.text.length,
      } as unknown as CountTokensUseCase,
      modelCaller,
      new RecordingSpeakerSuggester(modelCaller),
    );
    const callWith = (instructions: string) =>
      inferences.find((inference) => inference.instructions === instructions);
    const inputOf = (instructions: string) =>
      (callWith(instructions)?.messages[0].content[0] as TextContent).text;
    return {
      writer,
      summaryModel,
      admitted,
      inferences,
      collectUsage,
      callWith,
      inputOf,
    };
  }

  const suggesting = { suggestSpeakers: true, template: null };
  const councilTemplate = {
    templateId: randomUUID(),
    name: 'Ratsprotokoll',
    instructions:
      'Gliedere die Niederschrift nach Tagesordnungspunkten und halte jeden Beschluss mit dem Abstimmungsergebnis fest.',
  };
  const write = (writer: RecordingSummaryWriter) =>
    writer.write(
      recording,
      audioSourceId,
      Attribution.user(billedUserId),
      suggesting,
    );

  it('bills the speaker suggestion and the summary of the speaker-labelled transcript to the given user, with the summary model', async () => {
    const { writer, summaryModel, admitted, collectUsage, inputOf } = setup();

    const { summary } = await write(writer);

    expect(admitted).toEqual([
      { userId: billedUserId, orgId },
      { userId: billedUserId, orgId },
    ]);
    const recordingUsage = new CollectUsageCommand({
      organizationId: orgId,
      attribution: Attribution.user(billedUserId),
      category: UsageCategory.RECORDINGS,
      consumption: TokenConsumption.of(summaryModel, 1200, 300),
    });
    expect(collectUsage.execute.mock.calls).toEqual([
      [recordingUsage],
      [recordingUsage],
    ]);
    expect(summary).toMatchObject({
      content: '## Subject\n\nBudget 2027',
      title: 'Budget 2027',
      modelId: summaryModel.id,
      modelName: 'Mistral Large (Mistral)',
    });
    for (const instructions of [
      RECORDING_SPEAKER_SUGGESTION_INSTRUCTIONS,
      RECORDING_SUMMARY_INSTRUCTIONS,
    ]) {
      const input = inputOf(instructions);
      expect(input).toContain('Recording: Council meeting');
      expect(input).toContain(
        'Speaker 1: My name is Anna Weber. We adopt the budget.',
      );
      expect(input).toContain('Speaker 2: Agreed.');
    }
  });

  it('writes added minutes without the paid speaker-suggestion call', async () => {
    const { writer, inferences, collectUsage, inputOf } = setup();

    const { summary, suggestedSpeakers } = await writer.write(
      recording,
      audioSourceId,
      Attribution.user(billedUserId),
      { suggestSpeakers: false, template: null },
    );

    expect(inferences.map(({ instructions }) => instructions)).toEqual([
      RECORDING_SUMMARY_INSTRUCTIONS,
    ]);
    expect(collectUsage.execute).toHaveBeenCalledTimes(1);
    expect(suggestedSpeakers).toEqual([]);
    expect(inputOf(RECORDING_SUMMARY_INSTRUCTIONS)).not.toContain(
      'Named speakers',
    );
    expect(summary.content).toBe('## Subject\n\nBudget 2027');
  });

  it("bills a run whose user was deleted to the organization: admitted against the org budget only, recorded as the organization's usage", async () => {
    const { writer, summaryModel, admitted, collectUsage } = setup();

    await writer.write(
      recording,
      audioSourceId,
      Attribution.organization(),
      suggesting,
    );

    expect(admitted).toEqual([{ orgId }, { orgId }]);
    const organizationUsage = new CollectUsageCommand({
      organizationId: orgId,
      attribution: Attribution.organization(),
      category: UsageCategory.RECORDINGS,
      consumption: TokenConsumption.of(summaryModel, 1200, 300),
    });
    expect(collectUsage.execute.mock.calls).toEqual([
      [organizationUsage],
      [organizationUsage],
    ]);
  });

  it('leaves the placeholder name of a recording whose name is pending out of the input', async () => {
    const { writer, inputOf } = setup();
    const pending = new TeamRecording({
      name: 'Besprechung vom 15.07.2026',
      namePending: true,
      orgId,
      teamId: randomUUID(),
      createdByUserId: randomUUID(),
    });

    await writer.write(
      pending,
      audioSourceId,
      Attribution.user(billedUserId),
      suggesting,
    );

    for (const instructions of [
      RECORDING_SPEAKER_SUGGESTION_INSTRUCTIONS,
      RECORDING_SUMMARY_INSTRUCTIONS,
    ]) {
      expect(inputOf(instructions)).not.toContain('Besprechung vom');
    }
    expect(inputOf(RECORDING_SPEAKER_SUGGESTION_INSTRUCTIONS)).toMatch(
      /^Transcript:\n/,
    );
  });

  it('asks for minutes in the language of the transcript that refer to speakers by token, so their names can be shown', async () => {
    const { writer, callWith } = setup();

    await write(writer);

    const instructions = callWith(RECORDING_SUMMARY_INSTRUCTIONS)?.instructions;
    expect(instructions).toContain(
      'Write the minutes in the language of the transcript',
    );
    expect(instructions).toContain('write the speaker token {{speaker:N}}');
  });

  it('suggests the names the transcript states, and writes the summary knowing them so Participants does not repeat them', async () => {
    const { writer, inputOf } = setup();

    const { suggestedSpeakers } = await write(writer);

    expect(suggestedSpeakers).toEqual([
      { number: 1, label: 'speaker_0', name: 'Anna Weber', suggested: true },
    ]);
    expect(inputOf(RECORDING_SUMMARY_INSTRUCTIONS)).toContain(
      'Named speakers:\nSpeaker 1: Anna Weber\n\nTranscript:',
    );
  });

  it('takes the names from a reply in a code fence, with their whitespace collapsed', async () => {
    const { writer } = setup({
      suggestion: {
        text: '```json\n{"1": null, "2": "  Herr \\n Müller "}\n```',
      },
    });

    const { suggestedSpeakers } = await write(writer);

    expect(suggestedSpeakers).toEqual([
      { number: 2, label: 'speaker_1', name: 'Herr Müller', suggested: true },
    ]);
  });

  it.each([
    ['a reply that is not JSON', { text: 'Speaker 1 is Anna Weber.' }],
    ['a JSON array', { text: '["Anna Weber"]' }],
    ['an unknown speaker number', { text: '{"3": "Anna Weber"}' }],
    ['an empty name', { text: '{"1": "  "}' }],
    [
      'a name longer than a person may type',
      { text: `{"1": "${'A'.repeat(101)}"}` },
    ],
    ['a reply cut off at the token limit', { finishReason: 'length' as const }],
    [
      'a failed call',
      { error: new ProviderServerError({ provider: 'mistral' }) },
    ],
  ])(
    'writes the summary without suggestions after %s',
    async (_case, suggestion: Reply) => {
      const { writer, inputOf } = setup({ suggestion });

      const { summary, suggestedSpeakers } = await write(writer);

      expect(suggestedSpeakers).toEqual([]);
      expect(summary.content).toBe('## Subject\n\nBudget 2027');
      expect(inputOf(RECORDING_SUMMARY_INSTRUCTIONS)).not.toContain(
        'Named speakers',
      );
    },
  );

  it('writes the summary without suggestions when the named speakers would not fit, instead of refusing it after the paid suggestion call', async () => {
    const transcriptInput = recordingSummaryInput(
      recording.name,
      toTranscriptTurns(segments).map(formatTurn),
    );
    const instructionTokens = Math.max(
      RECORDING_SUMMARY_INSTRUCTIONS.length,
      RECORDING_SPEAKER_SUGGESTION_INSTRUCTIONS.length,
    );
    const { writer, inferences, inputOf } = setup({
      contextWindowSize:
        instructionTokens + transcriptInput.length + SUMMARY_OUTPUT_TOKENS + 5,
    });

    const { summary, suggestedSpeakers } = await write(writer);

    expect(inferences).toHaveLength(2);
    expect(suggestedSpeakers).toEqual([]);
    expect(summary.content).toBe('## Subject\n\nBudget 2027');
    expect(inputOf(RECORDING_SUMMARY_INSTRUCTIONS)).toBe(transcriptInput);
  });

  it('writes minutes from a copied template with the fixed rules before its instructions', async () => {
    const { writer, inferences } = setup();

    await writer.write(
      recording,
      audioSourceId,
      Attribution.user(billedUserId),
      {
        suggestSpeakers: false,
        template: councilTemplate,
      },
    );

    expect(inferences.map(({ instructions }) => instructions)).toEqual([
      recordingSummaryInstructions(councilTemplate.instructions),
    ]);
  });

  it('counts the instructions of a long template when refusing a transcript as too long, before either paid call', async () => {
    const longTemplate = {
      ...councilTemplate,
      instructions: councilTemplate.instructions.repeat(200),
    };
    const transcriptInput = recordingSummaryInput(
      recording.name,
      toTranscriptTurns(segments).map(formatTurn),
    );
    // Room for the built-in template's instructions, not for the long one.
    const contextWindowSize =
      Math.max(
        RECORDING_SUMMARY_INSTRUCTIONS.length,
        RECORDING_SPEAKER_SUGGESTION_INSTRUCTIONS.length,
      ) +
      transcriptInput.length +
      SUMMARY_OUTPUT_TOKENS;
    await expect(
      setup({ contextWindowSize }).writer.write(
        recording,
        audioSourceId,
        Attribution.user(billedUserId),
        { suggestSpeakers: false, template: null },
      ),
    ).resolves.toBeDefined();
    const { writer, admitted, inferences } = setup({ contextWindowSize });

    await expect(
      writer.write(recording, audioSourceId, Attribution.user(billedUserId), {
        suggestSpeakers: true,
        template: longTemplate,
      }),
    ).rejects.toBeInstanceOf(RecordingTranscriptTooLongError);
    expect(admitted).toEqual([]);
    expect(inferences).toEqual([]);
  });

  it('refuses a transcript beyond the context window before either paid call', async () => {
    const { writer, admitted, inferences } = setup({
      contextWindowSize: SUMMARY_OUTPUT_TOKENS + 100,
    });

    await expect(write(writer)).rejects.toBeInstanceOf(
      RecordingTranscriptTooLongError,
    );
    expect(admitted).toEqual([]);
    expect(inferences).toEqual([]);
  });

  it('makes no call when the budget of the org is used up', async () => {
    const { writer, inferences } = setup({
      admission: new CreditBudgetExceededError(),
    });

    await expect(write(writer)).rejects.toBeInstanceOf(
      CreditBudgetExceededError,
    );
    expect(inferences).toEqual([]);
  });

  it('fails a summary cut off at the token limit as too long, so the billed call is not retried and billed again', async () => {
    const { writer, inferences, collectUsage } = setup({
      summary: { finishReason: 'length' },
    });

    await expect(write(writer)).rejects.toBeInstanceOf(
      RecordingTranscriptTooLongError,
    );
    expect(inferences).toHaveLength(2);
    expect(collectUsage.execute).toHaveBeenCalledTimes(2);
  });

  it('hands out neither suggestions nor a summary of paid calls that reported no usage', async () => {
    const { writer } = setup({ usage: {} });

    await expect(write(writer)).rejects.toBeInstanceOf(
      RecordingSummaryGenerationFailedError,
    );
  });
});
