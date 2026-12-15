import type { UUID } from 'crypto';
import type { RecordingTemplate } from 'src/domain/recording-templates/domain/recording-template';
import type { WorkspaceRecordingTemplate } from 'src/domain/recording-templates/domain/workspace-recording-template.entity';
import type { ReadableCollectiveOwners } from 'src/iam/teams/application/models/collective-owner.model';

export abstract class RecordingTemplateRepository {
  abstract findById(
    id: UUID,
    options?: { lock?: boolean },
  ): Promise<RecordingTemplate | null>;
  /** The user's own templates plus those of the given teams and organization. */
  abstract findAllReadable(
    userId: UUID,
    collectiveOwners: ReadableCollectiveOwners,
  ): Promise<RecordingTemplate[]>;
  abstract findAllByWorkspaceId(
    workspaceId: UUID,
  ): Promise<WorkspaceRecordingTemplate[]>;
  abstract save(template: RecordingTemplate): Promise<RecordingTemplate>;
  abstract delete(template: RecordingTemplate): Promise<void>;
}
