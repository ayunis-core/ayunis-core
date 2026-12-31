import { normalizeTeamName } from './team-name';
import { TeamInvalidInputError } from './teams.errors';

describe(normalizeTeamName.name, () => {
  it('trims, so "Planning " cannot exist next to "Planning"', () => {
    expect(normalizeTeamName(' Planning\n')).toBe('Planning');
  });

  it('rejects a name that is only whitespace', () => {
    expect(() => normalizeTeamName(' \t ')).toThrow(TeamInvalidInputError);
  });
});
