import { describe, expect, it } from 'vitest';
import type { OwnerOption } from '@/features/resource-ownership';
import { proposedRecordingTemplateOwnerKey } from './proposed-recording-template-owner';

const personal: OwnerOption = {
  key: 'personal',
  selection: { ownerType: 'personal' },
  label: 'Nur ich',
};
const org: OwnerOption = {
  key: 'org',
  selection: { ownerType: 'org' },
  label: 'Organisation',
};
const privacy: OwnerOption = {
  key: 'team:privacy',
  selection: { ownerType: 'team', teamId: 'privacy' },
  label: 'Datenschutz',
};

describe('proposedRecordingTemplateOwnerKey', () => {
  it('preselects the team the assistant named, however the user spelled it', () => {
    expect(
      proposedRecordingTemplateOwnerKey(
        { owner_type: 'team', team_name: 'Team datenschutz' },
        [personal, org, privacy],
      ),
    ).toBe('team:privacy');
  });

  it('preselects the organisation when the user may create for it', () => {
    expect(
      proposedRecordingTemplateOwnerKey({ owner_type: 'org', team_name: '' }, [
        personal,
        org,
      ]),
    ).toBe('org');
  });

  it('falls back to personal for an owner the user may not create for', () => {
    expect(
      proposedRecordingTemplateOwnerKey({ owner_type: 'org', team_name: '' }, [
        personal,
        privacy,
      ]),
    ).toBe('personal');
    expect(
      proposedRecordingTemplateOwnerKey(
        { owner_type: 'team', team_name: 'Haushalt' },
        [personal, org, privacy],
      ),
    ).toBe('personal');
  });

  it('starts on personal while the call is still streaming its owner', () => {
    expect(proposedRecordingTemplateOwnerKey({}, [personal, org])).toBe(
      'personal',
    );
  });
});
