import { PromptSlot } from 'src/domain/runs/application/run-capabilities/run-capability';
import {
  aCapabilityContext,
  createAssembleToolUseCase,
  sectionsIn,
  toolNames,
} from 'src/domain/runs/testing/run-capability.fixture';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { ExcelAddInCapability } from './excel-add-in.capability';

describe('ExcelAddInCapability', () => {
  const capability = new ExcelAddInCapability(createAssembleToolUseCase());

  it('offers only the bounded Excel read tool and its targeting policy', async () => {
    const contribution = await capability.contribute(
      aCapabilityContext({ profile: { id: 'excel' } }),
    );

    expect(toolNames(contribution)).toEqual([ToolType.EXCEL_READ_RANGE]);
    expect(sectionsIn(contribution, PromptSlot.POLICIES)).toEqual([
      expect.stringMatching(
        /<excel_context>[\s\S]*current selection[\s\S]*named table[\s\S]*explicit range[\s\S]*used range[\s\S]*<\/excel_context>/,
      ),
    ]);
  });

  it('adds nothing when the model cannot use tools', async () => {
    expect(
      await capability.contribute(
        aCapabilityContext({ profile: { id: 'excel' }, canUseTools: false }),
      ),
    ).toEqual({});
  });
});
