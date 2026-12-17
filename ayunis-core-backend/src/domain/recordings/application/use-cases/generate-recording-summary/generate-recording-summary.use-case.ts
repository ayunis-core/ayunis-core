import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import type { UUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { RecordingAudio } from 'src/domain/recordings/application/models/recording-audio.model';
import { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository.port';
import { RecordingSpeakerNameRepository } from 'src/domain/recordings/application/ports/recording-speaker-name.repository.port';
import {
  RecordingSummaryRepository,
  type RecordingSummaryRun,
} from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import { UnexpectedRecordingError } from 'src/domain/recordings/application/recordings.errors';
import {
  RecordingSummaryWriter,
  type WrittenRecordingSummary,
} from 'src/domain/recordings/application/services/recording-summary-writer.service';
import type { Recording } from 'src/domain/recordings/domain/recording';
import type { RecordingSummary } from 'src/domain/recordings/domain/recording-summary.entity';
import { RecordingSummaryFailure } from 'src/domain/recordings/domain/recording-summary-failure.enum';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import { IndexTranscriptSummaryCommand } from 'src/domain/sources/application/use-cases/index-transcript-summary/index-transcript-summary.command';
import { IndexTranscriptSummaryUseCase } from 'src/domain/sources/application/use-cases/index-transcript-summary/index-transcript-summary.use-case';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { GenerateRecordingSummaryCommand } from './generate-recording-summary.command';

/**
 * One attempt of a summary run: generate the summary, store it (for the
 * minutes created with the recording, with the speaker names suggested for
 * it and its title as the recording's name), index it with the transcript
 * and mark it ready. A summary that was stored before an attempt failed is
 * indexed without being generated (and billed) again, and no names are
 * suggested again. When the run was superseded, or its minutes or recording
 * deleted, the attempt stops at the next step and writes nothing; errors are
 * left to the caller, which decides between retrying and failing the run.
 */
@Injectable()
export class GenerateRecordingSummaryUseCase {
  private readonly logger = new Logger(GenerateRecordingSummaryUseCase.name);

  constructor(
    private readonly recordings: RecordingRepository,
    private readonly summaries: RecordingSummaryRepository,
    private readonly speakerNames: RecordingSpeakerNameRepository,
    private readonly writer: RecordingSummaryWriter,
    private readonly indexTranscriptSummary: IndexTranscriptSummaryUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingError)
  async execute(command: GenerateRecordingSummaryCommand): Promise<void> {
    const { summaryId, runId } = command;
    this.logger.log({ summaryId, runId }, 'Generating recording summary');
    const summary = await this.summaries.claim({ summaryId, runId });
    if (!summary) {
      this.logger.log({ summaryId, runId }, 'Run superseded or finished');
      return;
    }
    const run = { summaryId: summary.id, runId };
    const { recordingId } = summary;
    const recording = await this.recordings.findById(recordingId);
    const audio = recording
      ? (await this.recordings.findAudio([recordingId])).get(recordingId)
      : undefined;
    if (!recording || !audio) {
      await this.fail(run);
      return;
    }
    const content =
      summary.content ?? (await this.generate(recording, audio, summary));
    if (content === null) return;
    await this.index(recording, audio, run, content);
  }

  // The recording and then the minutes are locked, in the order a deletion
  // of the minutes takes them, so minutes deleted meanwhile get no chunks and
  // minutes deleted afterwards take theirs along.
  @Transactional()
  private async index(
    recording: Recording,
    audio: RecordingAudio,
    run: { summaryId: UUID; runId: UUID },
    content: string,
  ): Promise<void> {
    if (!(await this.recordings.findById(recording.id, { lock: true }))) return;
    const current = await this.summaries.findOfRecording(
      recording.id,
      run.summaryId,
      { lock: true },
    );
    if (
      current?.runId !== run.runId ||
      current.status !== RecordingSummaryStatus.RUNNING
    ) {
      this.logger.log(run, 'Run superseded, finished or deleted');
      return;
    }
    const indexed = await this.indexTranscriptSummary.execute(
      new IndexTranscriptSummaryCommand(
        audio.sourceId,
        recording.orgId,
        run.summaryId,
        content,
      ),
    );
    if (indexed) await this.summaries.markReady(run);
    else await this.fail(run);
  }

  // A claimed run must not stay running: the job succeeds, so nothing retries
  // it, and Try again waits for it. A recording deleted meanwhile takes the
  // run along by cascade, which makes this a no-op.
  private async fail(run: RecordingSummaryRun): Promise<void> {
    this.logger.warn(
      run,
      'Recording or its audio is gone, failing the summary run',
    );
    await this.summaries.markFailed(
      run,
      RecordingSummaryFailure.SUMMARY_FAILED,
    );
  }

  /**
   * The generated summary, or null when it could no longer be stored. Billed
   * to the run's user; once that user is deleted, to the organization.
   */
  private async generate(
    recording: Recording,
    audio: RecordingAudio,
    summary: RecordingSummary,
  ): Promise<string | null> {
    const { id, runId, triggeredByUserId, createdWithRecording } = summary;
    const written = await this.writer.write(
      recording,
      audio.sourceId,
      triggeredByUserId
        ? Attribution.user(triggeredByUserId)
        : Attribution.organization(),
      { suggestSpeakers: createdWithRecording, template: summary.template },
    );
    const saved = await this.store(
      recording.id,
      { summaryId: id, runId },
      written,
      createdWithRecording,
    );
    return saved ? written.summary.content : null;
  }

  // Only the minutes created with the recording suggest speaker names and
  // name the recording. The suggestions and the title are stored only with
  // the text, which a later attempt or run never generates again, so names
  // are suggested once per recording. A name a person set meanwhile is kept.
  // The title names the recording only while its name is pending: a rename,
  // which ends the pending state, wins whenever it happens. The recording is
  // locked before its summary, in the order deleting the recording or the
  // minutes takes them, so they cannot deadlock.
  @Transactional()
  private async store(
    recordingId: UUID,
    run: RecordingSummaryRun,
    { summary, suggestedSpeakers }: WrittenRecordingSummary,
    createdWithRecording: boolean,
  ): Promise<boolean> {
    await this.recordings.findById(recordingId, { lock: true });
    const saved = await this.summaries.saveContent(run, summary);
    if (!saved) return false;
    if (!createdWithRecording) return true;
    await this.speakerNames.suggestNames(
      recordingId,
      new Map(suggestedSpeakers.map(({ label, name }) => [label, name])),
    );
    if (summary.title) {
      await this.recordings.replacePendingName(recordingId, summary.title);
    }
    return true;
  }
}
