import type { UUID } from 'crypto';
import { FeatureFlag } from 'src/config/feature-flag';
import { DeckArtifact } from 'src/domain/artifacts/domain/artifact.entity';
import { ArtifactToolAssemblerService } from 'src/domain/runs/application/services/artifact-tool-assembler.service';
import { PromptSlot } from 'src/domain/runs/application/models/run-capabilities/run-capability.model';
import {
  TEST_ORG_ID,
  TEST_USER_ID,
  aCapabilityContext,
  aThread,
  anAssemblyState,
  createAssembleToolUseCase,
  sectionsIn,
  toolNames,
} from 'src/domain/runs/testing/run-capability.fixture';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { createResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/testing/feature-flags.fixtures';
import { SlideDecksCapability } from './slide-decks.capability';

const OTHER_ORG_ID = '44444444-4444-4444-8444-444444444444' as UUID;

describe('SlideDecksCapability', () => {
  const thread = aThread();
  const deck = new DeckArtifact({
    threadId: thread.id,
    userId: TEST_USER_ID,
    title: 'Haushalt 2027',
  });

  function capability(slideDecksEnabled: boolean) {
    const resolved = <T>(value: T) => ({
      execute: jest.fn().mockResolvedValue(value),
    });
    const artifactTools = new ArtifactToolAssemblerService(
      createAssembleToolUseCase(),
      resolved([deck]) as never,
      resolved(null) as never,
      resolved([]) as never,
    );
    return new SlideDecksCapability(
      artifactTools,
      createResolveFeatureFlagsUseCase({
        [TEST_ORG_ID]: slideDecksEnabled ? [FeatureFlag.SlideDecks] : [],
        [OTHER_ORG_ID]: [FeatureFlag.SlideDecks],
      }),
    );
  }

  it('offers the deck tools and the deck instructions to an org with slide decks on', async () => {
    const contribution = await capability(true).contribute(
      aCapabilityContext({ thread }),
      anAssemblyState(),
    );

    expect(toolNames(contribution)).toEqual(
      expect.arrayContaining([
        ToolType.CREATE_DECK,
        ToolType.EDIT_DECK,
        ToolType.READ_DECK,
      ]),
    );
    expect(sectionsIn(contribution, PromptSlot.TOOL_USAGE).join()).toContain(
      '<deck_reference>',
    );
  });

  it('offers nothing to an org with slide decks off while another org has them on, even in a chat that already has a deck', async () => {
    const contribution = await capability(false).contribute(
      aCapabilityContext({ thread }),
      anAssemblyState(),
    );

    expect(contribution).toEqual({});
  });
});
