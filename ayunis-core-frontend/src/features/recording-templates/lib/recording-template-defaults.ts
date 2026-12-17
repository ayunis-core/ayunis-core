import type {
  RecordingTemplateDefaultResponseDto,
  RecordingTemplateResponseDto,
} from '@ayunis/api-client/schemas';
import {
  ownerKey,
  type CreationOwnerSelection,
} from '@/features/resource-ownership';

export const BUILT_IN_RECORDING_TEMPLATE_ID =
  '00000000-0000-0000-0000-000000000000';

/** Shown under its localized name, so name and instructions stay empty. */
const BUILT_IN_TEMPLATE: RecordingTemplateResponseDto = {
  id: BUILT_IN_RECORDING_TEMPLATE_ID,
  ownerType: 'builtIn',
  name: '',
  instructions: '',
};

export interface AppliedRecordingTemplateDefault {
  template: RecordingTemplateResponseDto;
  /**
   * `owner` when the owner set it, `org` when it is the organisation's
   * default, `builtIn` when nobody chose one.
   */
  source: 'owner' | 'org' | 'builtIn';
}

function storedOwnerKey(stored: RecordingTemplateDefaultResponseDto): string {
  switch (stored.ownerType) {
    case 'team':
      return ownerKey({ ownerType: 'team', teamId: stored.teamId ?? '' });
    case 'workspace':
      return ownerKey({
        ownerType: 'workspace',
        workspaceId: stored.workspaceId ?? '',
      });
    case 'personal':
    case 'org':
      return ownerKey({ ownerType: stored.ownerType });
  }
}

/**
 * The template the owner's meetings start with: its own default, else the
 * organisation's, else the built-in template. Mirrors the backend for the
 * defaults the user can read.
 */
export function appliedRecordingTemplateDefault(
  owner: CreationOwnerSelection,
  defaults: readonly RecordingTemplateDefaultResponseDto[],
): AppliedRecordingTemplateDefault {
  const of = (key: string) =>
    defaults.find((stored) => storedOwnerKey(stored) === key)?.template;
  const own = of(ownerKey(owner));
  if (own) return { template: own, source: 'owner' };
  const org = of('org');
  if (org) return { template: org, source: 'org' };
  return { template: BUILT_IN_TEMPLATE, source: 'builtIn' };
}

/**
 * The owners, among those the user manages, whose default the template may
 * be: a personal template only the user's; a team template the user's and
 * its team's; a workspace template its workspace's; an organisation or the
 * built-in template anyone's. The backend applies the same rules.
 */
export function recordingTemplateDefaultOwners(
  template: RecordingTemplateResponseDto,
  manageable: readonly CreationOwnerSelection[],
): CreationOwnerSelection[] {
  const allowed = (owner: CreationOwnerSelection): boolean => {
    switch (template.ownerType) {
      case 'builtIn':
      case 'org':
        return true;
      case 'personal':
        return owner.ownerType === 'personal';
      case 'team':
        return (
          owner.ownerType === 'personal' ||
          (owner.ownerType === 'team' && owner.teamId === template.teamId)
        );
      case 'workspace':
        return (
          owner.ownerType === 'workspace' &&
          owner.workspaceId === template.workspaceId
        );
    }
  };
  return manageable.filter(allowed);
}
