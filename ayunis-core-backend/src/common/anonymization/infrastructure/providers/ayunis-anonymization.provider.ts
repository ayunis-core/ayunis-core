import { Injectable, Logger } from '@nestjs/common';
import { AnonymizationPort } from 'src/common/anonymization/application/ports/anonymization.port';
import {
  AnonymizationFailedError,
  AnonymizationInputTooLongError,
} from 'src/common/anonymization/application/anonymization.errors';
import { MAX_ANONYMIZATION_TEXT_LENGTH } from 'src/common/anonymization/application/anonymization.constants';
import type { DetectionMeasurementContext } from 'src/common/anonymization/domain/detection-measurement-context';
import { resolveDetectionOverlaps } from 'src/common/anonymization/domain/detection-precedence';
import type { PiiDetection } from 'src/common/anonymization/domain/pii-detection';
import { getAyunisInference } from 'src/common/clients/ayunis-inference/generated/ayunisInference';
import type {
  Category,
  Detection,
} from 'src/common/clients/ayunis-inference/generated/ayunisInference.schemas';
import { wrapProviderFailure } from 'src/common/errors/wrap-provider-failure.helper';
import { AnonymizationMeasurementService } from './anonymization-measurement.service';
import { isAyunisCategory, mapAyunisCategory } from './ayunis-category.mapper';
import { utf16OffsetsByCodePoint } from './code-point-offsets';

/**
 * Detects PII through ayunis-inference's `POST /anonymize`, which chunks long
 * texts itself, so the whole text goes out in one request.
 */
@Injectable()
export class AyunisAnonymizationProvider extends AnonymizationPort {
  private readonly logger = new Logger(AyunisAnonymizationProvider.name);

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
    if (textLength > MAX_ANONYMIZATION_TEXT_LENGTH) {
      throw new AnonymizationInputTooLongError(
        textLength,
        MAX_ANONYMIZATION_TEXT_LENGTH,
      );
    }
    const categories = toCategoryFilter(entities);

    this.logger.debug({ textLength, entities }, 'Detecting PII');
    const startedAt = performance.now();
    const observation = this.measurement.start(text, entities, context);
    try {
      const response = await getAyunisInference().anonymize({
        text,
        ...(categories && { categories }),
      });
      // The service resolves overlaps itself; resolving again keeps the port's
      // disjointness guarantee independent of the remote implementation.
      const detections = resolveDetectionOverlaps(
        response.detections.map((detection) =>
          toPiiDetection(text, detection, utf16Offsets),
        ),
        text,
      );
      this.logger.log(
        {
          textLength,
          detectionCount: detections.length,
          durationMs: elapsedMs(startedAt),
        },
        'PII detection complete',
      );
      this.measurement.finish(observation, detections);
      return detections;
    } catch (error: unknown) {
      this.measurement.finish(observation);
      this.logger.error(
        { textLength, durationMs: elapsedMs(startedAt), err: error },
        'PII detection failed',
      );
      throw classifyFailure(error);
    }
  }
}

/**
 * Callers pass engine-agnostic categories as the filter; an unknown value is
 * a caller bug, not a reason to detect everything or nothing. An empty filter
 * detects every category, as Presidio does.
 */
function toCategoryFilter(
  entities: string[] | undefined,
): Category[] | undefined {
  if (!entities?.length) return undefined;
  const unknown = entities.filter((entity) => !isAyunisCategory(entity));
  if (unknown.length > 0) {
    throw new AnonymizationFailedError('unknown category filter', {
      unknownCategories: unknown,
    });
  }
  return entities.filter(isAyunisCategory);
}

/**
 * Every caller treats a detection failure as fatal and fail-closed (the
 * message is blocked rather than sent unmasked). Transport failures and
 * upstream 5xx group under PROVIDER_UNAVAILABLE_*_AYUNIS; a remaining 4xx
 * (401 token, 422 request shape) is our configuration or contract bug and
 * stays a distinct AnonymizationFailedError.
 */
function classifyFailure(error: unknown): Error {
  const providerError = wrapProviderFailure(error, { provider: 'ayunis' });
  if (providerError) return providerError;
  return new AnonymizationFailedError(
    error instanceof Error ? error.message : 'Unknown error',
    { error: error as Error },
  );
}

function toPiiDetection(
  text: string,
  detection: Detection,
  utf16Offsets: readonly number[],
): PiiDetection {
  // Clamped rather than trusted: the span comes from an external service.
  const start = utf16Offsets[detection.start] ?? text.length;
  const end = utf16Offsets[detection.end] ?? text.length;
  return {
    entityType: detection.entity_type,
    category: mapAyunisCategory(detection.category),
    text: text.substring(start, end),
    start,
    end,
    score: detection.score,
  };
}

function elapsedMs(startedAt: number): number {
  return Math.round((performance.now() - startedAt) * 100) / 100;
}
