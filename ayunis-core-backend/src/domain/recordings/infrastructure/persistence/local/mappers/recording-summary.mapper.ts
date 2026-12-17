import { Injectable } from '@nestjs/common';
import {
  RecordingSummary,
  type CopiedRecordingTemplate,
} from 'src/domain/recordings/domain/recording-summary.entity';
import type { RecordingSummaryRecord } from 'src/domain/recordings/infrastructure/persistence/local/schema/recording-summary.record';

type RecordingSummaryRow = Pick<
  RecordingSummaryRecord,
  | 'id'
  | 'recordingId'
  | 'builtInTemplate'
  | 'templateId'
  | 'templateName'
  | 'templateInstructions'
  | 'createdWithRecording'
  | 'runId'
  | 'status'
  | 'triggeredByUserId'
  | 'content'
  | 'modelId'
  | 'modelName'
  | 'generatedAt'
  | 'failure'
  | 'createdAt'
>;

@Injectable()
export class RecordingSummaryMapper {
  /** Takes records and the raw rows of RETURNING clauses alike. */
  toDomain(row: RecordingSummaryRow): RecordingSummary {
    return new RecordingSummary({
      id: row.id,
      recordingId: row.recordingId,
      template: this.templateOf(row),
      createdWithRecording: row.createdWithRecording,
      runId: row.runId,
      status: row.status,
      triggeredByUserId: row.triggeredByUserId,
      content: row.content,
      modelId: row.modelId,
      modelName: row.modelName,
      generatedAt: row.generatedAt,
      failure: row.failure,
      createdAt: row.createdAt,
    });
  }

  private templateOf(row: RecordingSummaryRow): CopiedRecordingTemplate | null {
    if (row.builtInTemplate) return null;
    return {
      templateId: row.templateId,
      // Set for every set of minutes not from the built-in template (check
      // constraint).
      name: row.templateName ?? '',
      instructions: row.templateInstructions ?? '',
    };
  }
}
