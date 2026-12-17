import type { UUID } from 'crypto';
import type { ResourceOwner } from 'src/domain/ownership/application/models/resource-owner.model';
import type { AbstractRecordingTemplateParams } from 'src/domain/recording-templates/domain/abstract-recording-template.entity';
import type { BuiltInRecordingTemplate } from 'src/domain/recording-templates/domain/built-in-recording-template';
import { OrgRecordingTemplate } from 'src/domain/recording-templates/domain/org-recording-template.entity';
import { PersonalRecordingTemplate } from 'src/domain/recording-templates/domain/personal-recording-template.entity';
import type { RecordingTemplate } from 'src/domain/recording-templates/domain/recording-template';
import { TeamRecordingTemplate } from 'src/domain/recording-templates/domain/team-recording-template.entity';
import { WorkspaceRecordingTemplate } from 'src/domain/recording-templates/domain/workspace-recording-template.entity';

export type RecordingTemplateOwner = ResourceOwner;

/** The scopes a template list can be requested for. */
export type RecordingTemplateListScope = Extract<
  RecordingTemplateOwner,
  { type: 'personal' | 'workspace' }
>;

/** A stored template or the built-in one. */
export type ReadableRecordingTemplate =
  RecordingTemplate | BuiltInRecordingTemplate;

/**
 * The template with the given content owned by `owner`; a personal owner is
 * the acting user.
 */
export function recordingTemplateOwnedBy(
  owner: RecordingTemplateOwner,
  params: AbstractRecordingTemplateParams,
  actingUserId: UUID,
): RecordingTemplate {
  switch (owner.type) {
    case 'personal':
      return new PersonalRecordingTemplate({ ...params, userId: actingUserId });
    case 'workspace':
      return new WorkspaceRecordingTemplate({
        ...params,
        workspaceId: owner.workspaceId,
      });
    case 'team':
      return new TeamRecordingTemplate({ ...params, teamId: owner.teamId });
    case 'org':
      return new OrgRecordingTemplate(params);
  }
}
