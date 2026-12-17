import type { UUID } from 'crypto';
import type {
  RecordingTemplateDefault,
  RecordingTemplateDefaultOwner,
  ResolvedRecordingTemplateDefault,
} from 'src/domain/recording-templates/domain/recording-template-default.entity';

/**
 * The templates a user can read: their own, those of the given teams and
 * organization, and those of the given workspaces, whose read access the
 * caller has checked.
 */
export interface RecordingTemplateReader {
  userId: UUID;
  orgId: UUID;
  teamIds: UUID[];
  workspaceIds: UUID[];
}

export abstract class RecordingTemplateDefaultRepository {
  /**
   * The defaults of the given owners in the reader's organization, each with
   * its template. A default whose template the reader cannot read is left
   * out, so the next default applies.
   */
  abstract findForOwners(
    owners: RecordingTemplateDefaultOwner[],
    reader: RecordingTemplateReader,
  ): Promise<ResolvedRecordingTemplateDefault[]>;
  /** Replaces the owner's default, if any. */
  abstract save(templateDefault: RecordingTemplateDefault): Promise<void>;
  abstract delete(owner: RecordingTemplateDefaultOwner): Promise<void>;
}
