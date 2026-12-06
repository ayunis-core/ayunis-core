import type { RecordingResponseDto } from '@ayunis/api-client/schemas';
import {
  ownerKey,
  ownerOf,
  type OwnerSelection,
} from '@/features/resource-ownership';

export interface RecordingOwnerFilterOption {
  /** `personal`, `org` or `team:<id>`. */
  key: string;
  owner: OwnerSelection;
}

interface NamedTeam {
  id: string;
  name: string;
}

function ownerKeyOf(recording: RecordingResponseDto): string | null {
  const owner = ownerOf(recording);
  return owner ? ownerKey(owner) : null;
}

const OWNER_TYPE_ORDER = ['personal', 'org', 'team'] as const;

/** The owners the given recordings belong to: personal, organisation, then each team by name. */
export function recordingOwnerFilterOptions(
  recordings: readonly RecordingResponseDto[],
  teams: readonly NamedTeam[],
): RecordingOwnerFilterOption[] {
  const options = new Map<string, RecordingOwnerFilterOption>();
  for (const recording of recordings) {
    const owner = ownerOf(recording);
    if (!owner) continue;
    const key = ownerKey(owner);
    if (!options.has(key)) options.set(key, { key, owner });
  }

  const teamName = (owner: OwnerSelection) =>
    owner.ownerType === 'team'
      ? (teams.find((team) => team.id === owner.teamId)?.name ?? owner.teamId)
      : '';

  return [...options.values()].sort(
    (a, b) =>
      OWNER_TYPE_ORDER.indexOf(a.owner.ownerType) -
        OWNER_TYPE_ORDER.indexOf(b.owner.ownerType) ||
      teamName(a.owner).localeCompare(teamName(b.owner)),
  );
}

/**
 * The recordings matching the search and owner filter, newest first. An empty
 * owner selection shows every owner.
 */
export function recordingTimeline(
  recordings: readonly RecordingResponseDto[],
  { search, ownerKeys }: { search: string; ownerKeys: ReadonlySet<string> },
): RecordingResponseDto[] {
  const query = search.trim().toLocaleLowerCase();
  return recordings
    .filter((recording) => {
      const key = ownerKeyOf(recording);
      return ownerKeys.size === 0 || (key !== null && ownerKeys.has(key));
    })
    .filter((recording) => recording.name.toLocaleLowerCase().includes(query))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
