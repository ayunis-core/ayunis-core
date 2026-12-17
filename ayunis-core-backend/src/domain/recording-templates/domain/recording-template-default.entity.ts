import { randomUUID, type UUID } from 'crypto';
import {
  BUILT_IN_RECORDING_TEMPLATE,
  BuiltInRecordingTemplate,
} from './built-in-recording-template';
import { OrgRecordingTemplate } from './org-recording-template.entity';
import { PersonalRecordingTemplate } from './personal-recording-template.entity';
import type { RecordingTemplate } from './recording-template';
import { TeamRecordingTemplate } from './team-recording-template.entity';
import { WorkspaceRecordingTemplate } from './workspace-recording-template.entity';

/** The person, workspace, team or organization a default belongs to. */
export type RecordingTemplateDefaultOwner =
  | { type: 'personal'; userId: UUID }
  | { type: 'workspace'; workspaceId: UUID }
  | { type: 'team'; teamId: UUID }
  | { type: 'org'; orgId: UUID };

export interface RecordingTemplateDefaultParams {
  id?: UUID;
  orgId: UUID;
  owner: RecordingTemplateDefaultOwner;
  /** `BUILT_IN_RECORDING_TEMPLATE_ID` for the built-in template. */
  templateId: UUID;
}

/** The template an owner's meetings start with; one per owner. */
export class RecordingTemplateDefault {
  readonly id: UUID;
  readonly orgId: UUID;
  readonly owner: RecordingTemplateDefaultOwner;
  readonly templateId: UUID;

  constructor(params: RecordingTemplateDefaultParams) {
    this.id = params.id ?? randomUUID();
    this.orgId = params.orgId;
    this.owner = params.owner;
    this.templateId = params.templateId;
  }
}

/** A stored default with the template it points at. */
export interface ResolvedRecordingTemplateDefault {
  owner: RecordingTemplateDefaultOwner;
  template: RecordingTemplate | BuiltInRecordingTemplate;
}

/**
 * Which templates an owner may default to: a person their own, a team or an
 * organization template; a team or workspace its own or an organization
 * template; the organization only an organization template. The built-in
 * template suits everyone.
 */
export function isAllowedAsDefault(
  owner: RecordingTemplateDefaultOwner,
  template: RecordingTemplate | BuiltInRecordingTemplate,
): boolean {
  if (
    template instanceof BuiltInRecordingTemplate ||
    template instanceof OrgRecordingTemplate
  ) {
    return true;
  }
  switch (owner.type) {
    case 'personal':
      return (
        template instanceof TeamRecordingTemplate ||
        (template instanceof PersonalRecordingTemplate &&
          template.userId === owner.userId)
      );
    case 'team':
      return (
        template instanceof TeamRecordingTemplate &&
        template.teamId === owner.teamId
      );
    case 'workspace':
      return (
        template instanceof WorkspaceRecordingTemplate &&
        template.workspaceId === owner.workspaceId
      );
    case 'org':
      return false;
  }
}

export function isSameDefaultOwner(
  a: RecordingTemplateDefaultOwner,
  b: RecordingTemplateDefaultOwner,
): boolean {
  switch (a.type) {
    case 'personal':
      return b.type === 'personal' && a.userId === b.userId;
    case 'workspace':
      return b.type === 'workspace' && a.workspaceId === b.workspaceId;
    case 'team':
      return b.type === 'team' && a.teamId === b.teamId;
    case 'org':
      return b.type === 'org' && a.orgId === b.orgId;
  }
}

/**
 * The template a meeting of `owner` starts with: the owner's default, else the
 * organization's, else the built-in template. `defaults` holds only defaults
 * whose template the user can read, so an unreadable one falls through.
 */
export function effectiveRecordingTemplate(
  owner: RecordingTemplateDefaultOwner,
  orgId: UUID,
  defaults: readonly ResolvedRecordingTemplateDefault[],
): RecordingTemplate | BuiltInRecordingTemplate {
  const of = (candidate: RecordingTemplateDefaultOwner) =>
    defaults.find((stored) => isSameDefaultOwner(stored.owner, candidate))
      ?.template;
  return of(owner) ?? of({ type: 'org', orgId }) ?? BUILT_IN_RECORDING_TEMPLATE;
}
