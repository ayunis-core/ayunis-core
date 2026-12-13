import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import type {
  SearchableRecording,
  UploadTimeRange,
} from 'src/domain/recordings/application/models/recording-search.model';
import { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository.port';
import { ListReadableCollectiveOwnersUseCase } from 'src/iam/teams/application/use-cases/list-readable-collective-owners/list-readable-collective-owners.use-case';
import { AssertWorkspaceReadAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-read-access/assert-workspace-read-access.use-case';
import { WorkspaceNotFoundError } from 'src/domain/workspaces/application/workspaces.errors';

/**
 * The recordings a chat's tools may read now, in one query: the user's own,
 * their teams', their organization's and, in a workspace chat the user can
 * still read, that workspace's; only those whose transcript is indexed.
 */
@Injectable()
export class SearchableRecordingsService {
  constructor(
    private readonly repository: RecordingRepository,
    private readonly listReadableOwners: ListReadableCollectiveOwnersUseCase,
    private readonly workspaceRead: AssertWorkspaceReadAccessUseCase,
    private readonly context: ContextService,
  ) {}

  async find(
    workspaceId: UUID | null,
    filter: { uploaded: UploadTimeRange; recordingIds?: UUID[] },
  ): Promise<SearchableRecording[]> {
    const { userId } = getRequiredUserContext(this.context);
    return this.repository.findSearchable({
      userId,
      owners: await this.listReadableOwners.execute(),
      workspaceId: await this.readableWorkspace(workspaceId),
      uploaded: filter.uploaded,
      recordingIds: filter.recordingIds,
    });
  }

  private async readableWorkspace(
    workspaceId: UUID | null,
  ): Promise<UUID | null> {
    if (!workspaceId) return null;
    try {
      await this.workspaceRead.execute({ workspaceId });
      return workspaceId;
    } catch (error) {
      if (error instanceof WorkspaceNotFoundError) return null;
      throw error;
    }
  }
}
