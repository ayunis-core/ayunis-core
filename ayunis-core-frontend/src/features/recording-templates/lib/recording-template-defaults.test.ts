import { describe, expect, it } from 'vitest';
import type {
  RecordingTemplateDefaultResponseDto,
  RecordingTemplateResponseDto,
} from '@ayunis/api-client/schemas';
import {
  ownerKey,
  type CreationOwnerSelection,
} from '@/features/resource-ownership';
import {
  appliedRecordingTemplateDefault,
  BUILT_IN_RECORDING_TEMPLATE_ID,
  recordingTemplateDefaultOwners,
} from './recording-template-defaults';

const template = (
  id: string,
  owner: Pick<
    RecordingTemplateResponseDto,
    'ownerType' | 'teamId' | 'workspaceId'
  >,
): RecordingTemplateResponseDto => ({
  id,
  name: id,
  instructions: 'Abschnitte.',
  ...owner,
});

const council = template('council', { ownerType: 'team', teamId: 'council' });
const orgMinutes = template('org', { ownerType: 'org' });
const budget = template('budget', {
  ownerType: 'workspace',
  workspaceId: 'budget',
});

const stored = (
  owner: Pick<
    RecordingTemplateDefaultResponseDto,
    'ownerType' | 'teamId' | 'workspaceId'
  >,
  storedTemplate: RecordingTemplateResponseDto,
): RecordingTemplateDefaultResponseDto => ({
  ...owner,
  template: storedTemplate,
});

describe('appliedRecordingTemplateDefault', () => {
  it('shows an owner’s own default as the owner’s', () => {
    expect(
      appliedRecordingTemplateDefault(
        { ownerType: 'team', teamId: 'council' },
        [
          stored({ ownerType: 'org' }, orgMinutes),
          stored({ ownerType: 'team', teamId: 'council' }, council),
        ],
      ),
    ).toEqual({ template: council, source: 'owner' });
  });

  it('shows the organisation’s default as inherited where the owner has none', () => {
    expect(
      appliedRecordingTemplateDefault(
        { ownerType: 'workspace', workspaceId: 'budget' },
        [
          stored({ ownerType: 'org' }, orgMinutes),
          stored({ ownerType: 'team', teamId: 'council' }, council),
        ],
      ),
    ).toEqual({ template: orgMinutes, source: 'org' });
  });

  it('shows the built-in template, not as the organisation’s, where neither the owner nor the organisation has a default', () => {
    expect(
      appliedRecordingTemplateDefault({ ownerType: 'personal' }, []),
    ).toMatchObject({
      template: { id: BUILT_IN_RECORDING_TEMPLATE_ID, ownerType: 'builtIn' },
      source: 'builtIn',
    });
  });
});

describe('recordingTemplateDefaultOwners', () => {
  const manageable: CreationOwnerSelection[] = [
    { ownerType: 'personal' },
    { ownerType: 'org' },
    { ownerType: 'team', teamId: 'council' },
    { ownerType: 'team', teamId: 'zoning' },
    { ownerType: 'workspace', workspaceId: 'budget' },
  ];
  const keysFor = (candidate: RecordingTemplateResponseDto) =>
    recordingTemplateDefaultOwners(candidate, manageable).map(ownerKey);

  it('offers a personal template only as the user’s own default', () => {
    expect(keysFor(template('own', { ownerType: 'personal' }))).toEqual([
      'personal',
    ]);
  });

  it('offers a team template to the user and its own team, not to another team or the organisation', () => {
    expect(keysFor(council)).toEqual(['personal', 'team:council']);
  });

  it('offers a workspace template only to its workspace', () => {
    expect(keysFor(budget)).toEqual(['workspace:budget']);
  });

  it('offers organisation and built-in templates to every managed owner', () => {
    const everyone = [
      'personal',
      'org',
      'team:council',
      'team:zoning',
      'workspace:budget',
    ];
    expect(keysFor(orgMinutes)).toEqual(everyone);
    expect(
      keysFor(
        template(BUILT_IN_RECORDING_TEMPLATE_ID, { ownerType: 'builtIn' }),
      ),
    ).toEqual(everyone);
  });

  it('offers nothing for owners the user does not manage', () => {
    expect(
      recordingTemplateDefaultOwners(council, [{ ownerType: 'personal' }]),
    ).toEqual([{ ownerType: 'personal' }]);
    expect(recordingTemplateDefaultOwners(budget, [])).toEqual([]);
  });
});
