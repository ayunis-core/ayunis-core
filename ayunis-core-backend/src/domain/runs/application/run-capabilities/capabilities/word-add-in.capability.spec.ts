import { PromptSlot } from 'src/domain/runs/application/run-capabilities/run-capability';
import {
  aCapabilityContext,
  createAssembleToolUseCase,
  sectionsIn,
  toolNames,
} from 'src/domain/runs/testing/run-capability.fixture';
import { WordAddInCapability } from './word-add-in.capability';

describe('WordAddInCapability', () => {
  const capability = new WordAddInCapability(createAssembleToolUseCase());

  it('offers just the Word read tool and distinguishes a document question from a selection', async () => {
    const contribution = await capability.contribute(
      aCapabilityContext({ profile: { id: 'word' } }),
    );
    expect(toolNames(contribution)).toEqual(['word__read_document']);
    expect(sectionsIn(contribution, PromptSlot.POLICIES)).toEqual([
      expect.stringMatching(/target "body"[\s\S]*target "selection"/),
    ]);
  });

  it('never advertises document access when the model cannot use tools', async () => {
    const contribution = await capability.contribute(
      aCapabilityContext({ profile: { id: 'word' }, canUseTools: false }),
    );
    expect(contribution.tools).toBeUndefined();
    expect(sectionsIn(contribution, PromptSlot.POLICIES)).toEqual([
      expect.stringContaining('Ask the user to paste'),
    ]);
  });
});
