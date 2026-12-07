import { SetUserInstructionsTool } from './set-user-instructions-tool.entity';

describe('SetUserInstructionsTool', () => {
  const tool = new SetUserInstructionsTool();

  it('rejects whitespace-only instructions, which would wipe the saved profile', () => {
    expect(() => tool.validateParams({ instructions: ' \n\t ' })).toThrow();
  });

  it('accepts instructions with text', () => {
    expect(
      tool.validateParams({ instructions: 'Sie arbeitet im Bauamt.' }),
    ).toEqual({ instructions: 'Sie arbeitet im Bauamt.' });
  });
});
