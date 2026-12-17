import { randomUUID } from 'crypto';
import { BUILT_IN_RECORDING_TEMPLATE } from './built-in-recording-template';
import { OrgRecordingTemplate } from './org-recording-template.entity';
import { PersonalRecordingTemplate } from './personal-recording-template.entity';
import {
  effectiveRecordingTemplate,
  isAllowedAsDefault,
  type RecordingTemplateDefaultOwner,
} from './recording-template-default.entity';
import { TeamRecordingTemplate } from './team-recording-template.entity';
import { WorkspaceRecordingTemplate } from './workspace-recording-template.entity';

const orgId = randomUUID();
const userId = randomUUID();
const teamId = randomUUID();
const workspaceId = randomUUID();
const content = { orgId, name: 'Ratsprotokoll', instructions: 'Abschnitte.' };

const personal = new PersonalRecordingTemplate({ ...content, userId });
const colleaguePersonal = new PersonalRecordingTemplate({
  ...content,
  userId: randomUUID(),
});
const team = new TeamRecordingTemplate({ ...content, teamId });
const otherTeam = new TeamRecordingTemplate({
  ...content,
  teamId: randomUUID(),
});
const workspace = new WorkspaceRecordingTemplate({ ...content, workspaceId });
const otherWorkspace = new WorkspaceRecordingTemplate({
  ...content,
  workspaceId: randomUUID(),
});
const org = new OrgRecordingTemplate(content);

const owners = {
  person: { type: 'personal', userId },
  team: { type: 'team', teamId },
  workspace: { type: 'workspace', workspaceId },
  org: { type: 'org', orgId },
} satisfies Record<string, RecordingTemplateDefaultOwner>;

describe('isAllowedAsDefault', () => {
  it.each([
    ['person', 'their personal template', personal],
    ['person', 'a team template', team],
    ['person', 'an organization template', org],
    ['person', 'the built-in template', BUILT_IN_RECORDING_TEMPLATE],
    ['team', 'its own template', team],
    ['team', 'an organization template', org],
    ['team', 'the built-in template', BUILT_IN_RECORDING_TEMPLATE],
    ['workspace', 'its own template', workspace],
    ['workspace', 'an organization template', org],
    ['workspace', 'the built-in template', BUILT_IN_RECORDING_TEMPLATE],
    ['org', 'an organization template', org],
    ['org', 'the built-in template', BUILT_IN_RECORDING_TEMPLATE],
  ] as const)('lets a %s default to %s', (owner, _, template) => {
    expect(isAllowedAsDefault(owners[owner], template)).toBe(true);
  });

  it.each([
    ['person', 'a colleague’s personal template', colleaguePersonal],
    ['person', 'a workspace template', workspace],
    ['team', 'a personal template', personal],
    ['team', 'another team’s template', otherTeam],
    ['team', 'a workspace template', workspace],
    ['workspace', 'another workspace’s template', otherWorkspace],
    ['workspace', 'a team template', team],
    ['workspace', 'a personal template', personal],
    ['org', 'a workspace template', workspace],
    ['org', 'a team template', team],
    ['org', 'a personal template', personal],
  ] as const)('refuses a %s defaulting to %s', (owner, _, template) => {
    expect(isAllowedAsDefault(owners[owner], template)).toBe(false);
  });
});

describe('effectiveRecordingTemplate', () => {
  it('takes the owner’s default over the organization’s', () => {
    expect(
      effectiveRecordingTemplate(owners.team, orgId, [
        { owner: owners.org, template: org },
        { owner: owners.team, template: team },
      ]),
    ).toBe(team);
  });

  it('falls back to the organization’s default when the owner has none the user can read', () => {
    expect(
      effectiveRecordingTemplate(owners.workspace, orgId, [
        { owner: owners.org, template: org },
        { owner: owners.team, template: team },
      ]),
    ).toBe(org);
  });

  it('falls back to the built-in template without any default', () => {
    expect(effectiveRecordingTemplate(owners.person, orgId, [])).toBe(
      BUILT_IN_RECORDING_TEMPLATE,
    );
  });

  it('keeps an owner’s explicit built-in default over the organization’s', () => {
    expect(
      effectiveRecordingTemplate(owners.person, orgId, [
        { owner: owners.org, template: org },
        { owner: owners.person, template: BUILT_IN_RECORDING_TEMPLATE },
      ]),
    ).toBe(BUILT_IN_RECORDING_TEMPLATE);
  });
});
