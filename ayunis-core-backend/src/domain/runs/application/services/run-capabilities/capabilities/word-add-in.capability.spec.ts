import { PromptSlot } from 'src/domain/runs/application/models/run-capabilities/run-capability.model';
import {
  aCapabilityContext,
  createAssembleToolUseCase,
  sectionsIn,
  toolNames,
} from 'src/domain/runs/testing/run-capability.fixture';
import { WordAddInCapability } from './word-add-in.capability';

describe('WordAddInCapability', () => {
  const capability = new WordAddInCapability(createAssembleToolUseCase());

  it('offers Word read and proposal tools and distinguishes body from selection', async () => {
    const contribution = await capability.contribute(
      aCapabilityContext({ profile: { id: 'word' } }),
    );
    expect(toolNames(contribution)).toEqual([
      'word__read_document',
      'create_document',
      'update_document',
    ]);
    expect(sectionsIn(contribution, PromptSlot.POLICIES)).toEqual([
      expect.stringMatching(/target "body"[\s\S]*target "selection"/),
    ]);
  });

  it('gives revision guidance using the tools available in Word', async () => {
    const contribution = await capability.contribute(
      aCapabilityContext({ profile: { id: 'word' } }),
    );
    const update = contribution.tools?.find(
      ({ name }) => name === 'update_document',
    );

    expect(update?.description).toContain('proposal from this chat');
    const guidance = [
      update?.descriptionLong,
      JSON.stringify(update?.parameters),
    ];
    expect(guidance.join(' ')).not.toMatch(
      /read_document|edit_document|create\/update\/edit/,
    );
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
