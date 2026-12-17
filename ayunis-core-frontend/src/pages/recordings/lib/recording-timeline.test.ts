import { describe, expect, it } from 'vitest';
import type { RecordingResponseDto } from '@ayunis/api-client/schemas';
import {
  recordingOwnerFilterOptions,
  recordingTimeline,
} from './recording-timeline';

const recording = (
  id: string,
  createdAt: string,
  owner: Pick<RecordingResponseDto, 'ownerType' | 'teamId'>,
  name = id,
): RecordingResponseDto => ({
  id,
  name,
  creatorName: null,
  status: 'ready',
  summaries: [],
  createdAt,
  updatedAt: createdAt,
  ...owner,
});

const personal = recording('personal', '2026-12-01T10:00:00.000Z', {
  ownerType: 'personal',
});
const org = recording('org', '2026-12-03T10:00:00.000Z', { ownerType: 'org' });
const teamB = recording('team-b', '2026-12-02T10:00:00.000Z', {
  ownerType: 'team',
  teamId: 'b',
});
const teamA = recording('team-a', '2026-11-30T10:00:00.000Z', {
  ownerType: 'team',
  teamId: 'a',
});
const all = [personal, org, teamB, teamA];
const teams = [
  { id: 'a', name: 'Zoning' },
  { id: 'b', name: 'Audit' },
];

const ids = (items: RecordingResponseDto[]) => items.map(({ id }) => id);

describe('recordingTimeline', () => {
  it('lists every owner newest first when nothing is filtered', () => {
    expect(
      ids(recordingTimeline(all, { search: '', ownerKeys: new Set() })),
    ).toEqual(['org', 'team-b', 'personal', 'team-a']);
  });

  it('keeps only the recordings of the selected owners', () => {
    expect(
      ids(
        recordingTimeline(all, {
          search: '',
          ownerKeys: new Set(['personal', 'team:a']),
        }),
      ),
    ).toEqual(['personal', 'team-a']);
  });

  it('matches the search case-insensitively within the selected owners', () => {
    const items = [
      recording(
        'budget',
        '2026-12-01T10:00:00.000Z',
        { ownerType: 'org' },
        'Budget review',
      ),
      recording(
        'council',
        '2026-12-02T10:00:00.000Z',
        { ownerType: 'org' },
        'Council',
      ),
      recording(
        'team-budget',
        '2026-12-03T10:00:00.000Z',
        { ownerType: 'team', teamId: 'a' },
        'Budget',
      ),
    ];
    expect(
      ids(
        recordingTimeline(items, {
          search: '  bUDGET ',
          ownerKeys: new Set(['org']),
        }),
      ),
    ).toEqual(['budget']);
  });
});

describe('recordingOwnerFilterOptions', () => {
  it('offers only the owners present: personal, organisation, then teams by name', () => {
    expect(
      recordingOwnerFilterOptions([teamA, org, teamB, personal], teams).map(
        ({ key }) => key,
      ),
    ).toEqual(['personal', 'org', 'team:b', 'team:a']);
  });
});
