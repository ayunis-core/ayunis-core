import { Injectable, Logger } from '@nestjs/common';
import { randomUUID, type UUID } from 'crypto';
import { Observable, catchError, map, throwError } from 'rxjs';
import { GetInferenceUseCase } from 'src/domain/models/application/use-cases/get-inference/get-inference.use-case';
import { GetInferenceCommand } from 'src/domain/models/application/use-cases/get-inference/get-inference.command';
import {
  InferenceFailedError,
  InferenceTokenLimitError,
} from 'src/domain/models/application/models.errors';
import { StreamInferenceUseCase } from 'src/domain/models/application/use-cases/stream-inference/stream-inference.use-case';
import { StreamInferenceInput } from 'src/domain/models/application/use-cases/stream-inference/stream-inference.command';
import type {
  InferenceCallTerminal,
  InferenceCallTerminalHandler,
} from 'src/domain/models/application/models/inference-call-terminal.model';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { GetPermittedLanguageModelsUseCase } from 'src/domain/models/application/use-cases/get-permitted-language-models/get-permitted-language-models.use-case';
import { GetPermittedLanguageModelsQuery } from 'src/domain/models/application/use-cases/get-permitted-language-models/get-permitted-language-models.query';
import { AdmitPaidCallCommand } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.command';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { CheckFairUseQuery } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.query';
import { CheckFairUseUseCase } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.use-case';
import { RecordPaidCallCommand } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.command';
import { RecordPaidCallUseCase } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.use-case';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import { TokenPricing } from 'src/iam/quotas/application/models/call-pricing.model';
import { OpenAIRequestMapper } from 'src/domain/openai-compat/application/services/openai-request.mapper';
import { OpenAIResponseMapper } from 'src/domain/openai-compat/application/services/openai-response.mapper';
import {
  OpenAIStreamMapper,
  OpenAIStreamSession,
} from 'src/domain/openai-compat/application/services/openai-stream.mapper';
import {
  OpenAIInvalidRequestError,
  OpenAIModelNotFoundError,
  OpenAITokenLimitError,
  OpenAIUnexpectedError,
  OpenAIUsageAccountingFailedError,
} from 'src/domain/openai-compat/application/openai-compat.errors';
import {
  ExecuteOpenAIChatCompletionCommand,
  type ChatCompletionPrincipal,
} from './execute-openai-chat-completion.command';
import { OpenAIFileContentService } from 'src/domain/openai-compat/application/services/openai-file-content.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { ChatCompletionResponse } from 'src/domain/openai-compat/application/models/openai-response.model';
import type { ChatCompletionChunk } from 'src/domain/openai-compat/application/models/openai-chunk.model';
import { ProviderErrorReason } from 'src/common/errors/extract-provider-error-diagnostics.helper';

/**
 * Sole orchestrator on the OpenAI-compat path. Wraps `Get/StreamInference`
 * and is the only caller of the quotas billing use cases on this surface.
 * The controller stays purely DTO↔command + SSE framing + HTTP filter.
 *
 * Each request makes exactly one provider call: the monetary gate runs once
 * before it, and retries are left to the API caller. Critical usage
 * accounting is supplied through the models module's call-terminal hook.
 */
@Injectable()
export class ExecuteOpenAIChatCompletionUseCase {
  private readonly logger = new Logger(ExecuteOpenAIChatCompletionUseCase.name);

  constructor(
    private readonly getPermittedLanguageModelsUseCase: GetPermittedLanguageModelsUseCase,
    private readonly getInferenceUseCase: GetInferenceUseCase,
    private readonly streamInferenceUseCase: StreamInferenceUseCase,
    private readonly checkFairUseUseCase: CheckFairUseUseCase,
    private readonly admitPaidCallUseCase: AdmitPaidCallUseCase,
    private readonly recordPaidCallUseCase: RecordPaidCallUseCase,
    private readonly fileContentService: OpenAIFileContentService,
    private readonly requestMapper: OpenAIRequestMapper,
    private readonly responseMapper: OpenAIResponseMapper,
    private readonly streamMapper: OpenAIStreamMapper,
  ) {}

  @HandleUnexpectedErrors(OpenAIUnexpectedError)
  async executeNonStreaming(
    command: ExecuteOpenAIChatCompletionCommand,
  ): Promise<ChatCompletionResponse> {
    const model = await this.prepare(command);
    const request = await this.fileContentService.expand(
      command.request,
      apiBilling(command.principal),
    );
    const { systemPrompt, messages } =
      this.requestMapper.toInferenceMessages(request);

    const tools = this.requestMapper.toToolSchemas(request);

    const inferenceCommand = new GetInferenceCommand({
      model,
      messages,
      tools,
      toolChoice: this.requestMapper.toModelToolChoice(request),
      instructions: systemPrompt || undefined,
      acceptTokenLimitCompletion: true,
      onCallTerminal: this.accountCall(model, command.principal),
    });
    await this.admitPaidCallUseCase.execute(
      new AdmitPaidCallCommand(
        apiBilling(command.principal),
        TokenPricing.of(model),
      ),
    );
    const response = await this.executeNonStreamingInference(inferenceCommand);

    return this.responseMapper.toResponse({
      id: this.completionId(),
      modelName: command.request.model,
      response,
      tools,
    });
  }

  private async executeNonStreamingInference(
    command: GetInferenceCommand,
  ): ReturnType<GetInferenceUseCase['execute']> {
    try {
      return await this.getInferenceUseCase.execute(command);
    } catch (error) {
      if (error instanceof InferenceTokenLimitError) {
        throw new OpenAITokenLimitError(error.metadata);
      }
      throw this.mapProviderInputError(error);
    }
  }

  @HandleUnexpectedErrors(OpenAIUnexpectedError)
  async executeStreaming(
    command: ExecuteOpenAIChatCompletionCommand,
  ): Promise<Observable<ChatCompletionChunk>> {
    const model = await this.prepare(command);
    const request = await this.fileContentService.expand(
      command.request,
      apiBilling(command.principal),
    );
    const { systemPrompt, messages } =
      this.requestMapper.toInferenceMessages(request);

    const completionId = this.completionId();
    await this.admitPaidCallUseCase.execute(
      new AdmitPaidCallCommand(
        apiBilling(command.principal),
        TokenPricing.of(model),
      ),
    );

    const source$ = this.streamInferenceUseCase.execute(
      new StreamInferenceInput({
        model,
        messages,
        systemPrompt,
        tools: this.requestMapper.toToolSchemas(request),
        toolChoice: this.requestMapper.toModelToolChoice(request),
        onCallTerminal: this.accountCall(model, command.principal),
      }),
    );

    let isFirst = true;
    // Per-stream session — currently translates provider-native tool-call
    // indices into OpenAI's contiguous zero-based numbering.
    const session = new OpenAIStreamSession();

    return this.mapProviderInputErrors(source$).pipe(
      map((chunk) => {
        const mapped = this.streamMapper.toChunk({
          id: completionId,
          modelName: command.request.model,
          chunk,
          isFirst,
          session,
        });
        if (mapped !== null) isFirst = false;
        return mapped;
      }),
      // Drop chunks that mapped to null (e.g. empty deltas).
      filterNonNull(),
    );
  }

  private accountCall(
    model: LanguageModel,
    principal: ChatCompletionPrincipal,
  ): InferenceCallTerminalHandler {
    return async ({ outcome, usage }) => {
      const requestId = this.requestMapper.newRequestId();
      try {
        await this.recordPaidCallUseCase.execute(
          new RecordPaidCallCommand({
            billing: apiBilling(principal),
            pricing: TokenPricing.of(model),
            quantities: usage ?? null,
            requestId,
            missingUsage: () => this.usageMissing(model, requestId, outcome),
          }),
        );
      } catch (error) {
        if (error instanceof OpenAIUsageAccountingFailedError) throw error;
        this.logger.error(
          { requestId, outcome, errorName: (error as Error).name },
          'Critical usage write failed after a completed provider call',
        );
        throw new OpenAIUsageAccountingFailedError({
          requestId,
          outcome,
          reason: 'usage_write_failed',
        });
      }
    };
  }

  private usageMissing(
    model: LanguageModel,
    requestId: UUID,
    outcome: InferenceCallTerminal['outcome'],
  ): OpenAIUsageAccountingFailedError {
    this.logger.error(
      {
        requestId,
        outcome,
        modelId: model.id,
        modelName: model.name,
        provider: model.provider,
        reason: 'usage_missing',
      },
      'Paid provider call terminated without usage data',
    );
    return new OpenAIUsageAccountingFailedError({
      requestId,
      outcome,
      reason: 'usage_missing',
    });
  }

  private async prepare(
    command: ExecuteOpenAIChatCompletionCommand,
  ): Promise<LanguageModel> {
    const model = await this.resolveModel(
      command.principal.orgId,
      command.request.model,
    );
    await this.checkFairUseUseCase.execute(
      new CheckFairUseQuery(command.principal, model),
    );
    return model;
  }

  private async resolveModel(
    orgId: ReturnType<typeof randomUUID>,
    alias: string,
  ): Promise<LanguageModel> {
    const permitted = await this.getPermittedLanguageModelsUseCase.execute(
      new GetPermittedLanguageModelsQuery(orgId),
    );
    const match = permitted.find((pm) => pm.model.aliases.includes(alias));
    if (!match) {
      this.logger.debug(
        {
          orgId,
          requestedModel: alias,
        },
        'OpenAI-compat model not found',
      );
      throw new OpenAIModelNotFoundError(alias);
    }
    return match.model;
  }

  private completionId(): string {
    return `chatcmpl-${randomUUID()}`;
  }

  private mapProviderInputError(error: unknown): unknown {
    if (!isProviderRequestRejection(error)) return error;
    const reason = error.metadata?.upstreamReason;
    if (reason === ProviderErrorReason.CONTEXT_LENGTH_EXCEEDED) {
      return new OpenAIInvalidRequestError(
        "Request exceeds the model's context length",
        error.metadata,
      );
    }
    if (reason === ProviderErrorReason.INVALID_TOOL_SCHEMA) {
      const param = error.metadata?.upstreamParam;
      const location = typeof param === 'string' ? ` at '${param}'` : '';
      return new OpenAIInvalidRequestError(
        `Invalid tool schema${location}`,
        error.metadata,
      );
    }
    return error;
  }

  private mapProviderInputErrors<T>(source$: Observable<T>): Observable<T> {
    return source$.pipe(
      catchError((error: unknown) =>
        throwError(() => this.mapProviderInputError(error)),
      ),
    );
  }
}

function isProviderRequestRejection(
  error: unknown,
): error is InferenceFailedError {
  if (!(error instanceof InferenceFailedError)) return false;
  const status = error.metadata?.upstreamStatus;
  return typeof status === 'number' && status >= 400 && status < 500;
}

/** RxJS operator: drop null/undefined emissions, narrow the type. */
function filterNonNull<T>() {
  return (source: Observable<T | null>): Observable<T> =>
    new Observable<T>((subscriber) => {
      return source.subscribe({
        next: (value) => {
          if (value !== null) subscriber.next(value);
        },
        error: (err) => subscriber.error(err),
        complete: () => subscriber.complete(),
      });
    });
}

// Everything the OpenAI-compatible endpoint consumes, including the OCR of
// inline files, is billed as `api` to the calling key.
function apiBilling(principal: ChatCompletionPrincipal): Billing {
  return {
    organizationId: principal.orgId,
    attribution: Attribution.apiKey(principal.apiKeyId),
    category: UsageCategory.API,
  };
}
