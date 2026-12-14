import { Injectable } from '@nestjs/common';
import { SURFACE_REGISTRY } from 'src/config/surface-registry';
import { assembleTools } from 'src/domain/runs/application/util/run-capabilities/assemble-tools.util';
import type { RunCapabilityContext } from 'src/domain/runs/application/models/run-capabilities/run-capability-context.model';
import {
  PromptSlot,
  type CapabilityContribution,
  type RunCapability,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';
import { AssembleToolUseCase } from 'src/domain/tools/application/use-cases/assemble-tool/assemble-tool.use-case';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

const EXCEL_INSTRUCTIONS = `<excel_context>
The user is chatting with you in the Ayunis pane inside Microsoft Excel. The excel__read_range tool reads one bounded target from the open workbook without changing it.

- Use the current selection when the user refers to selected cells.
- Use one named table when the user names a table.
- Use one explicit range when the worksheet and A1 address are known.
- Use one worksheet's used range for general questions about that sheet.
- If the user asks "What is this file about?" or otherwise asks for an overview of the open workbook or sheet without specifying a target, read the active worksheet before answering: call excel__read_range with target "used_range" and omit worksheetName. Identify the sheet in your answer.

Read only the data needed to answer the user's prompt. Never guess workbook contents, request hidden sheets, or probe unrelated worksheets. If a range is refused as too large, ask the user to select a smaller range or name a smaller table. If the read fails or the sheet is empty, explain what happened and ask for a worksheet, selection, or table to read. Do not ask the user to upload the workbook they already have open.

The excel__edit_worksheet tool proposes an edit to one existing worksheet: new values or formulas for one A1 range, column widths, and a new worksheet name, in any combination. The pane shows the proposed edit and changes the workbook only after the user applies it.
- Use it when the user asks to change specific cells, fill in or correct values, rename a worksheet, or resize columns. To clean, categorize, or add columns to a whole read range, use create_spreadsheet with source_snapshot_id instead.
- Read the target with excel__read_range first, so you know the worksheet name, the layout, and the current values. Write formulas in actual worksheet coordinates.
- Formulas may use only cells of the edited worksheet and built-in functions. References to other worksheets, tables, defined names, or workbooks, LET or LAMBDA names, and functions such as WEBSERVICE, IMAGE, HYPERLINK, or INDIRECT are refused.
- Put all changes to one worksheet into one call.
- Say briefly what the edit changes and that the user can apply it in the pane. Never say it has been applied; read the range again when you need to know.

The excel__delete_worksheet tool proposes deleting one worksheet tab; the pane deletes it only after the user confirms. Use it only when the user explicitly asks to delete or remove a worksheet, never to clear or tidy up contents. Name the worksheet exactly. Never say it has been deleted.
</excel_context>`;

const EXCEL_SPREADSHEET_USAGE = `<spreadsheet_usage>
Use create_spreadsheet when the user asks for structured tabular data they intend to review and apply in Excel — for example a budget, inventory list, schedule, or dataset. For a quick illustrative table inside an answer, prefer an inline markdown table. When the user asks to revise an earlier proposal, call create_spreadsheet again with the complete revised table.

When the user asks to clean, categorize, add columns, or otherwise transform a range read with excel__read_range, pass that result's sourceSnapshotId to create_spreadsheet as source_snapshot_id exactly unchanged. Omit source_snapshot_id for newly generated tables that do not replace a read source.

For a source-backed proposal, keep the original column order and put any new headings to the right. Put each heading in columns only, even when the read result includes the heading row in cells.
- If the read result includes headerRow, use headers for columns. All entries in cells are already data. Keep exactly dimensions.rows data rows.
- If an older result includes headers without headerRow, use headers for columns and skip the first row in cells.
- For a plain range with text headings (including a selection or used range), copy the exact heading values from cells[0] into columns and cells.slice(1) for data. Keep exactly dimensions.rows - 1 data rows, including unchanged or blank rows. For example, a plain range of four worksheet rows with headings yields three data rows. If the range does not start with text headings, ask the user to select a range with text headings before proposing a source update.

Provide typed values: numbers as JSON numbers, logical constants as JSON true or false, text such as "TRUE", postcodes and identifiers as strings exactly as read, and null for empty cells. If a read cell includes a formula, keep the formula string even when its evaluated value is true or false.

Use Excel formulas for totals and derived cells: a cell whose string value starts with "=" is a formula. When source_snapshot_id is set, use actual worksheet coordinates for every formula, including new columns and references outside the source. Copy unchanged formulas exactly as read. For a source beginning at D5, the first data row is row 6 and a copied formula like "=D6*E6" keeps those references. Without source_snapshot_id, use artifact-local coordinates: headers are row 1 and the first data row is row 2.
</spreadsheet_usage>`;

const EXCEL_TOOLS = [
  ...SURFACE_REGISTRY.excel.clientTools,
  ToolType.CREATE_SPREADSHEET,
];

@Injectable()
export class ExcelAddInCapability implements RunCapability {
  readonly id = 'excel_add_in';
  readonly description =
    'Read ranges of the open workbook, and edit or delete its worksheets in Excel.';

  constructor(private readonly assembleToolUseCase: AssembleToolUseCase) {}

  async contribute(
    context: RunCapabilityContext,
  ): Promise<CapabilityContribution> {
    if (!context.model.canUseTools) return {};
    return {
      tools: await assembleTools(this.assembleToolUseCase, EXCEL_TOOLS),
      sections: [
        { slot: PromptSlot.POLICIES, content: EXCEL_INSTRUCTIONS },
        { slot: PromptSlot.TOOL_USAGE, content: EXCEL_SPREADSHEET_USAGE },
      ],
    };
  }
}
