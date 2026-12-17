import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { randomUUID, type UUID } from 'crypto';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { ReadableRecordingTemplate } from 'src/domain/recording-templates/application/models/recording-template-owner.model';
import { FindUsableRecordingTemplateQuery } from 'src/domain/recording-templates/application/use-cases/find-usable-recording-template/find-usable-recording-template.query';
import { FindUsableRecordingTemplateUseCase } from 'src/domain/recording-templates/application/use-cases/find-usable-recording-template/find-usable-recording-template.use-case';
import { BuiltInRecordingTemplate } from 'src/domain/recording-templates/domain/built-in-recording-template';
import { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository.port';
import { RecordingSummaryRepository } from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import {
  RecordingNotFoundError,
  RecordingSummaryAlreadyExistsError,
  RecordingTranscriptNotReadyError,
  UnexpectedRecordingError,
} from 'src/domain/recordings/application/recordings.errors';
import { RecordingAccessService } from 'src/domain/recordings/application/services/recording-access.service';
import { RecordingSummaryScheduler } from 'src/domain/recordings/application/services/recording-summary-scheduler.service';
import type { Recording } from 'src/domain/recordings/domain/recording';
import type {
  CopiedRecordingTemplate,
  RecordingSummary,
} from 'src/domain/recordings/domain/recording-summary.entity';
import { WorkspaceRecording } from 'src/domain/recordings/domain/workspace-recording.entity';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { AddRecordingSummaryCommand } from './add-recording-summary.command';

const TRANSCRIBED = [SourceStatus.READY, SourceStatus.REINDEXING];

function copiedTemplateOf(
  template: ReadableRecordingTemplate,
): CopiedRecordingTemplate | null {
  if (template instanceof BuiltInRecordingTemplate) return null;
  return {
    templateId: template.id,
    name: template.name,
    instructions: template.instructions,
  };
}

/**
 * "Add minutes": minutes from a template the user can read for a recording
 * whose transcript is ready, billed to the user who asked. The template's
 * name and instructions are copied onto them. They neither suggest speaker
 * names nor name the recording, and do not count towards the recording upload
 * limit.
 */
@Injectable()
export class AddRecordingSummaryUseCase {
  private readonly logger = new Logger(AddRecordingSummaryUseCase.name);

  constructor(
    private readonly recordings: RecordingRepository,
    private readonly summaries: RecordingSummaryRepository,
    private readonly access: RecordingAccessService,
    private readonly scheduler: RecordingSummaryScheduler,
    private readonly context: ContextService,
    private readonly findUsableTemplate: FindUsableRecordingTemplateUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingError)
  async execute(
    command: AddRecordingSummaryCommand,
  ): Promise<RecordingSummary> {
    const { recordingId, templateId } = command;
    this.logger.log({ recordingId, templateId }, 'Adding recording summary');
    const { userId } = getRequiredUserContext(this.context);
    const recording = await this.recordings.findById(recordingId);
    if (!recording) throw new RecordingNotFoundError(recordingId);
    await this.access.requireWrite(recording);
    const summary = await this.create(recording, templateId, userId);
    // Queued once the minutes are committed, so the job finds them.
    await this.scheduler.schedule(summary, recording.orgId, userId);
    return summary;
  }

  // The template stays locked until the minutes are stored, so it can be
  // neither changed after it was copied nor deleted before they reference it.
  @Transactional()
  private async create(
    recording: Recording,
    templateId: UUID,
    userId: UUID,
  ): Promise<RecordingSummary> {
    if (!(await this.recordings.findById(recording.id, { lock: true }))) {
      throw new RecordingNotFoundError(recording.id);
    }
    const template = await this.findUsableTemplate.execute(
      new FindUsableRecordingTemplateQuery(
        templateId,
        recording instanceof WorkspaceRecording ? recording.workspaceId : null,
      ),
    );
    const audio = (await this.recordings.findAudio([recording.id])).get(
      recording.id,
    );
    if (!audio || !TRANSCRIBED.includes(audio.sourceStatus)) {
      throw new RecordingTranscriptNotReadyError(recording.id);
    }
    const summary = await this.summaries.createAdded(
      recording.id,
      randomUUID(),
      userId,
      copiedTemplateOf(template),
    );
    if (!summary) throw new RecordingSummaryAlreadyExistsError(recording.id);
    return summary;
  }
}
