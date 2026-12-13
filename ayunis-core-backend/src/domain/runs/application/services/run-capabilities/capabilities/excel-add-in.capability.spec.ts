import { PromptSlot } from 'src/domain/runs/application/models/run-capabilities/run-capability.model';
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

  it('offers bounded workbook reads, confirmed worksheet edits and deletions, and reusable spreadsheet creation', async () => {
    const contribution = await capability.contribute(
      aCapabilityContext({ profile: { id: 'excel' } }),
    );

    expect(toolNames(contribution)).toEqual([
      ToolType.EXCEL_READ_RANGE,
      ToolType.EXCEL_EDIT_WORKSHEET,
      ToolType.EXCEL_DELETE_WORKSHEET,
      ToolType.CREATE_SPREADSHEET,
    ]);
    const spreadsheetTool = contribution.tools?.find(
      (tool) => tool.type === ToolType.CREATE_SPREADSHEET,
    );
    expect(spreadsheetTool?.description).toEqual(expect.any(String));
    expect(spreadsheetTool?.description).not.toContain('code_execution');
    expect(sectionsIn(contribution, PromptSlot.POLICIES)).toEqual([
      expect.stringMatching(
        /<excel_context>[\s\S]*current selection[\s\S]*named table[\s\S]*explicit range[\s\S]*used range[\s\S]*<\/excel_context>/,
      ),
    ]);
    const [spreadsheetUsage] = sectionsIn(contribution, PromptSlot.TOOL_USAGE);
    expect(spreadsheetUsage).toContain('<spreadsheet_usage>');
    expect(spreadsheetUsage).toContain('create_spreadsheet');
    expect(spreadsheetUsage).toContain('source_snapshot_id');
    expect(spreadsheetUsage).toContain('exactly unchanged');
    expect(spreadsheetUsage).toContain('actual worksheet coordinates');
    expect(spreadsheetUsage).toContain('artifact-local coordinates');
    expect(spreadsheetUsage).not.toContain('update_spreadsheet');
    expect(spreadsheetUsage).not.toContain('code_execution');
  });

  it('instructs the model to read the active worksheet for questions about the open file', async () => {
    const contribution = await capability.contribute(
      aCapabilityContext({ profile: { id: 'excel' } }),
    );

    expect(sectionsIn(contribution, PromptSlot.POLICIES)).toEqual([
      expect.stringMatching(
        /What is this file about\?[\s\S]*excel__read_range with target "used_range" and omit worksheetName/,
      ),
    ]);
  });

  it('maps the first row of a plain range to headings only for source-backed proposals', async () => {
    const contribution = await capability.contribute(
      aCapabilityContext({ profile: { id: 'excel' } }),
    );
    const [spreadsheetUsage] = sectionsIn(contribution, PromptSlot.TOOL_USAGE);

    expect(spreadsheetUsage).toMatch(
      /plain range[\s\S]*cells\[0\][\s\S]*columns[\s\S]*cells\.slice\(1\)[\s\S]*dimensions\.rows - 1/,
    );
  });

  it('adds nothing when the model cannot use tools', async () => {
    expect(
      await capability.contribute(
        aCapabilityContext({ profile: { id: 'excel' }, canUseTools: false }),
      ),
    ).toEqual({});
  });
});
