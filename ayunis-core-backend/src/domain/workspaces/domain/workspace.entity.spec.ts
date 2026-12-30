import {
  aWorkspace,
  TEST_ORG_ID,
} from 'src/domain/workspaces/testing/workspace.fixtures';
import { Workspace } from './workspace.entity';
import { InvalidWorkspaceNameError } from './workspaces.errors';

describe('Workspace', () => {
  it('keeps its name when renamed to an invalid one', () => {
    const workspace = aWorkspace({ name: 'Bürgeranfragen' });

    expect(() => workspace.rename(' Feuerwehr')).toThrow(
      InvalidWorkspaceNameError,
    );
    expect(workspace.name).toBe('Bürgeranfragen');
  });

  it('loads a stored workspace that does not meet the current rules', () => {
    const stored = {
      orgId: TEST_ORG_ID,
      name: ' Feuerwehr ',
      description: 'a'.repeat(5000),
      instruction: '  ',
      icon: 'Flame!',
      color: '#12345',
    };

    expect(new Workspace(stored)).toMatchObject(stored);
  });
});
