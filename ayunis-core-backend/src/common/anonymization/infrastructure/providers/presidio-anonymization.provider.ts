import { AnonymizationMeasurementService } from './anonymization-measurement.service';
import type { DetectionMeasurementContext } from 'src/common/anonymization/domain/detection-measurement-context';
import { Injectable, Logger } from '@nestjs/common';
import pLimit from 'p-limit';
import { AnonymizationPort } from 'src/common/anonymization/application/ports/anonymization.port';
import {
  AnonymizationFailedError,
  AnonymizationInputTooLongError,
} from 'src/common/anonymization/application/anonymization.errors';
import { wrapProviderFailure } from 'src/common/errors/wrap-provider-failure.helper';
import { PiiDetection } from 'src/common/anonymization/domain/pii-detection';
import { mapPresidioEntityToCategory } from './presidio-entity-category.mapper';
import { getMSPresidioPIIDetectionAPI } from 'src/common/clients/anonymize/generated/mSPresidioPIIDetectionAPI';
import type { RecognizerResult } from 'src/common/clients/anonymize/generated/mSPresidioPIIDetectionAPI.schemas';
import {
  ANONYMIZATION_CHUNK_CONCURRENCY,
  ANONYMIZATION_CHUNK_LENGTH,
  ANONYMIZATION_CHUNK_OVERLAP,
  MAX_ANONYMIZATION_TEXT_LENGTH,
} from 'src/common/anonymization/application/anonymization.constants';
import {
  mergeChunkSpans,
  splitIntoChunks,
  type TextChunk,
} from './presidio-text-chunks';
import { resolveDetectionOverlaps } from 'src/common/anonymization/domain/detection-precedence';
import { createDetectionRetryPolicy } from './detection-retry-policy';

function backoff(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * The UTF-16 offset of every code point in `text`, plus a final entry for the
 * end of the string. The anonymize service returns Python string indices,
 * which count code points, so its spans have to be translated before
 * substring/slice — those count UTF-16 code units, where an astral character
 * is two (AYC-905). The table's length is the code point count the service
 * sees, which is also what the input-size limit is measured in.
 */
function utf16OffsetsByCodePoint(text: string): number[] {
  const offsets: number[] = [];
  for (let offset = 0; offset < text.length; offset += 1) {
    offsets.push(offset);
    if ((text.codePointAt(offset) ?? 0) > 0xffff) {
      offset += 1;
    }
  }
  offsets.push(text.length);
  return offsets;
}

@Injectable()
export class PresidioAnonymizationProvider extends AnonymizationPort {
  private readonly logger = new Logger(PresidioAnonymizationProvider.name);

  constructor(private readonly measurement: AnonymizationMeasurementService) {
    super();
  }

  async detect(
    text: string,
    entities?: string[],
    context?: DetectionMeasurementContext,
  ): Promise<PiiDetection[]> {
    const utf16Offsets = utf16OffsetsByCodePoint(text);
    const textLength = utf16Offsets.length - 1;
    this.validateTextLength(textLength);

    this.logger.debug({ textLength, entities }, 'Detecting PII');
    const startedAt = performance.now();

    const codePoints = Array.from(text);
    const chunks = splitIntoChunks(
      codePoints,
      ANONYMIZATION_CHUNK_LENGTH,
      ANONYMIZATION_CHUNK_OVERLAP,
    );

    const observation = this.measurement.start(text, entities, context);
    try {
      const results = await this.detectChunks(chunks, entities, codePoints);
      const detections = resolveDetectionOverlaps(
        results.map((result) => this.toDetection(text, result, utf16Offsets)),
        text,
      );

      this.logDetectionComplete(
        textLength,
        chunks.length,
        detections.length,
        startedAt,
      );

      this.measurement.finish(observation, detections);
      return detections;
    } catch (error: unknown) {
      this.measurement.finish(observation);
      this.logDetectionFailure(textLength, startedAt, error);
      // Every caller treats a service-call pipeline failure as fatal and
      // fail-closed (the user's message is blocked rather than sent unmasked),
      // so this catch is their single classification point. Transport failures
      // and upstream 5xx group under PROVIDER_UNAVAILABLE_*_ANONYMIZE. A
      // remaining 4xx means our request shape drifted despite local validation
      // and stays a distinct AnonymizationFailedError (AYC-654).
      const providerError = wrapProviderFailure(error, {
        provider: 'anonymize',
      });
      if (providerError) {
        throw providerError;
      }
      throw new AnonymizationFailedError(
        error instanceof Error ? error.message : 'Unknown error',
        { error: error as Error },
      );
    }
  }

  private validateTextLength(textLength: number): void {
    if (textLength > MAX_ANONYMIZATION_TEXT_LENGTH) {
      throw new AnonymizationInputTooLongError(
        textLength,
        MAX_ANONYMIZATION_TEXT_LENGTH,
      );
    }
  }

  private async detectChunks(
    chunks: readonly TextChunk[],
    entities: string[] | undefined,
    codePoints: readonly string[],
  ): Promise<RecognizerResult[]> {
    const limit = pLimit(ANONYMIZATION_CHUNK_CONCURRENCY);
    // One failed chunk fails the whole text, so the remaining chunks must not
    // go on requesting and retrying after the caller has its error.
    const failed = new AbortController();
    const resultsPerChunk = await Promise.all(
      chunks.map((chunk) =>
        limit(async () => {
          try {
            return await this.detectWithRetry(
              chunk.text,
              entities,
              chunk.end - chunk.start,
              failed.signal,
            );
          } catch (error) {
            failed.abort(error);
            throw error;
          }
        }),
      ),
    );
    return mergeChunkSpans(chunks, resultsPerChunk, codePoints);
  }

  private async detectWithRetry(
    text: string,
    entities: string[] | undefined,
    textLength: number,
    textFailed: AbortSignal,
  ): Promise<RecognizerResult[]> {
    const client = getMSPresidioPIIDetectionAPI();
    const retryDelay = createDetectionRetryPolicy();
    for (let attempt = 1; ; attempt++) {
      textFailed.throwIfAborted();
      try {
        const response = await client.analyzeTextAnalyzePost({
          text,
          entities: entities ?? null,
        });
        return response.results;
      } catch (error) {
        const retryInMs = retryDelay(error);
        if (retryInMs === undefined) {
          throw error;
        }
        this.logger.warn(
          { textLength, attempt, retryInMs },
          'PII detection temporarily unavailable before a response; retrying',
        );
        await backoff(retryInMs);
      }
    }
  }

  private logDetectionComplete(
    textLength: number,
    chunkCount: number,
    detectionCount: number,
    startedAt: number,
  ): void {
    this.logger.log(
      {
        textLength,
        chunkCount,
        detectionCount,
        durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
      },
      'PII detection complete',
    );
  }

  private logDetectionFailure(
    textLength: number,
    startedAt: number,
    error: unknown,
  ): void {
    this.logger.error(
      {
        textLength,
        durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
        err: error,
      },
      'PII detection failed',
    );
  }

  private toDetection(
    text: string,
    result: RecognizerResult,
    utf16Offsets: readonly number[],
  ): PiiDetection {
    // Clamped rather than trusted: the span comes from an external service.
    const start = utf16Offsets[result.start] ?? text.length;
    const end = utf16Offsets[result.end] ?? text.length;
    return {
      entityType: result.entity_type,
      category: mapPresidioEntityToCategory(result.entity_type),
      text: text.substring(start, end),
      start,
      end,
      score: result.score,
    };
  }
}
