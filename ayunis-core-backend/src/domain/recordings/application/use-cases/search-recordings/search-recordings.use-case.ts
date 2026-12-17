import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  citedRecordingSummary,
  type RecordingSearchResult,
  type SearchableRecording,
} from 'src/domain/recordings/application/models/recording-search.model';
import {
  resolveSpeakerNames,
  speakerName,
  type RecordingSpeaker,
} from 'src/domain/recordings/application/models/recording-speaker.model';
import { RecordingSummaryRepository } from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import { UnexpectedRecordingError } from 'src/domain/recordings/application/recordings.errors';
import { RecordingSpeakersService } from 'src/domain/recordings/application/services/recording-speakers.service';
import { SearchableRecordingsService } from 'src/domain/recordings/application/services/searchable-recordings.service';
import type { RecordingSummary } from 'src/domain/recordings/domain/recording-summary.entity';
import { SearchMultiContentQuery } from 'src/domain/rag/indexers/application/use-cases/search-content/search-content.query';
import { SearchContentUseCase } from 'src/domain/rag/indexers/application/use-cases/search-content/search-content.use-case';
import type { IndexMatch } from 'src/domain/rag/indexers/domain/index-match.entity';
import { IndexType } from 'src/domain/rag/indexers/domain/value-objects/index-type.enum';
import { FindContentChunksByIdsQuery } from 'src/domain/sources/application/use-cases/find-content-chunks-by-ids/find-content-chunks-by-ids.query';
import { FindContentChunksByIdsUseCase } from 'src/domain/sources/application/use-cases/find-content-chunks-by-ids/find-content-chunks-by-ids.use-case';
import type { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';
import { SearchRecordingsQuery } from './search-recordings.query';

const MAX_MATCHES_PER_QUERY = 10;
const MAX_TOTAL_MATCHES = 20;

interface FoundChunk {
  chunk: TextSourceContentChunk;
  recording: SearchableRecording;
  matchedQueries: string[];
}

/**
 * Searches the transcripts and summaries of every recording the user can read
 * now: their own, their teams', their organization's and, in a workspace
 * chat, that workspace's.
 */
@Injectable()
export class SearchRecordingsUseCase {
  private readonly logger = new Logger(SearchRecordingsUseCase.name);

  constructor(
    private readonly searchable: SearchableRecordingsService,
    private readonly searchContent: SearchContentUseCase,
    private readonly findContentChunks: FindContentChunksByIdsUseCase,
    private readonly speakers: RecordingSpeakersService,
    private readonly summaries: RecordingSummaryRepository,
    private readonly context: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingError)
  async execute(
    query: SearchRecordingsQuery,
  ): Promise<RecordingSearchResult[]> {
    const { orgId } = getRequiredUserContext(this.context);
    this.logger.log(
      {
        queryCount: query.queries.length,
        workspaceId: query.workspaceId,
        uploaded: query.uploaded,
        recordingIds: query.recordingIds,
      },
      'Searching recordings',
    );
    const recordings = await this.searchable.find(query.workspaceId, {
      uploaded: query.uploaded,
      recordingIds: query.recordingIds,
    });
    if (recordings.length === 0) return [];
    const matches = await this.searchContent.executeMulti(
      new SearchMultiContentQuery({
        orgId,
        queries: query.queries,
        documentIds: recordings.map(({ audioSourceId }) => audioSourceId),
        type: IndexType.PARENT_CHILD,
        limit: MAX_MATCHES_PER_QUERY,
      }),
    );
    return this.toResults(matches.slice(0, MAX_TOTAL_MATCHES), recordings);
  }

  private async toResults(
    matches: IndexMatch[],
    recordings: SearchableRecording[],
  ): Promise<RecordingSearchResult[]> {
    if (matches.length === 0) return [];
    const found = await this.findChunks(matches, recordings);
    const [speakers, summaries] = await Promise.all([
      this.speakersOf(found.map(({ recording }) => recording.id)),
      this.summariesOf(found),
    ]);
    return found.flatMap((match) => {
      const speakersOfMatch = speakers.get(match.recording.id) ?? [];
      const position = match.chunk.transcriptPosition();
      if (position.kind === 'transcript') {
        return [toResult(match, speakersOfMatch, null)];
      }
      const summary = position.summaryId && summaries.get(position.summaryId);
      // Minutes deleted since the index was searched are left out.
      return summary ? [toResult(match, speakersOfMatch, summary)] : [];
    });
  }

  private async findChunks(
    matches: IndexMatch[],
    recordings: SearchableRecording[],
  ): Promise<FoundChunk[]> {
    const chunks = await this.findContentChunks.execute(
      new FindContentChunksByIdsQuery(
        matches.map(({ entry }) => entry.relatedChunkId),
      ),
    );
    const chunksById = new Map(chunks.map((found) => [found.chunk.id, found]));
    const recordingsByAudio = new Map(
      recordings.map((recording) => [recording.audioSourceId, recording]),
    );
    return matches.flatMap(({ entry, matchedQueries }) => {
      const withSource = chunksById.get(entry.relatedChunkId);
      const recording =
        withSource && recordingsByAudio.get(withSource.sourceId);
      if (!withSource || !recording) return [];
      return [{ chunk: withSource.chunk, recording, matchedQueries }];
    });
  }

  /** The sets of minutes, by id, of the recordings with summary matches. */
  private async summariesOf(
    found: FoundChunk[],
  ): Promise<Map<UUID, RecordingSummary>> {
    const recordingIds = found
      .filter(({ chunk }) => chunk.transcriptPosition().kind === 'summary')
      .map(({ recording }) => recording.id);
    const byRecording = await this.summaries.findByRecordingIds([
      ...new Set(recordingIds),
    ]);
    return new Map(
      [...byRecording.values()].flat().map((summary) => [summary.id, summary]),
    );
  }

  /** Read when the search runs, so a rename applies without reindexing. */
  private async speakersOf(
    recordingIds: UUID[],
  ): Promise<Map<UUID, RecordingSpeaker[]>> {
    const unique = [...new Set(recordingIds)];
    const speakers = await Promise.all(
      unique.map((id) => this.speakers.namedSpeakersOf(id)),
    );
    return new Map(unique.map((id, index) => [id, speakers[index]]));
  }
}

function toResult(
  { chunk, recording, matchedQueries }: FoundChunk,
  speakers: RecordingSpeaker[],
  summary: RecordingSummary | null,
): RecordingSearchResult {
  const position = chunk.transcriptPosition();
  return {
    chunkId: chunk.id,
    content: resolveSpeakerNames(chunk.content, speakers),
    recording: {
      id: recording.id,
      name: recording.name,
      uploadedAt: recording.uploadedAt,
    },
    position,
    summary: summary && citedRecordingSummary(summary),
    speakers:
      position.kind === 'transcript'
        ? position.speakerNumbers.map((number) => speakerName(number, speakers))
        : [],
    matchedQueries,
  };
}
