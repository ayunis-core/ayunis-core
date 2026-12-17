import type { OwnerOption } from '@/features/resource-ownership';

export const PERSONAL_RECORDING_TEMPLATE_OWNER = 'personal';

interface OwnerProposal {
  owner_type?: 'personal' | 'team' | 'org';
  team_name?: string;
}

const normalizedTeamName = (name: string) =>
  name
    .trim()
    .replace(/^team\s+/i, '')
    .toLocaleLowerCase();

function isProposed(proposal: OwnerProposal, option: OwnerOption): boolean {
  switch (proposal.owner_type) {
    case 'org':
      return option.selection.ownerType === 'org';
    case 'team':
      return (
        option.selection.ownerType === 'team' &&
        normalizedTeamName(option.label) ===
          normalizedTeamName(proposal.team_name ?? '')
      );
    case 'personal':
    case undefined:
      return false;
  }
}

/**
 * The owner option the create card starts on: the one the assistant proposed,
 * if the user may create templates for it, else personal.
 */
export function proposedRecordingTemplateOwnerKey(
  proposal: OwnerProposal,
  options: readonly OwnerOption[],
): string {
  return (
    options.find((option) => isProposed(proposal, option))?.key ??
    PERSONAL_RECORDING_TEMPLATE_OWNER
  );
}
