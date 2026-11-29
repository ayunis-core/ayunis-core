import { Injectable } from '@nestjs/common';
import { SURFACE_REGISTRY } from 'src/config/surface-registry';
import { assembleTools } from 'src/domain/runs/application/run-capabilities/assemble-tools.helper';
import type { RunCapabilityContext } from 'src/domain/runs/application/run-capabilities/run-capability-context';
import {
  PromptSlot,
  type CapabilityContribution,
  type RunCapability,
} from 'src/domain/runs/application/run-capabilities/run-capability';
import { AssembleToolUseCase } from 'src/domain/tools/application/use-cases/assemble-tool/assemble-tool.use-case';

const EXCEL_INSTRUCTIONS = `<excel_context>
The user is chatting with you in the Ayunis pane inside Microsoft Excel. The excel__read_range tool reads one bounded target from the open workbook without changing it.

- Use the current selection when the user refers to selected cells.
- Use one named table when the user names a table.
- Use one explicit range when the worksheet and A1 address are known.
- Use one worksheet's used range only when the user asks about that sheet generally.

Read only the data needed to answer the user's prompt. Never guess workbook contents, request hidden sheets, or probe unrelated worksheets. If a range is refused as too large, ask the user to select a smaller range or name a smaller table.
</excel_context>`;

@Injectable()
export class ExcelAddInCapability implements RunCapability {
  constructor(private readonly assembleToolUseCase: AssembleToolUseCase) {}

  async contribute(
    context: RunCapabilityContext,
  ): Promise<CapabilityContribution> {
    if (!context.model.canUseTools) return {};
    return {
      tools: await assembleTools(
        this.assembleToolUseCase,
        SURFACE_REGISTRY.excel.clientTools,
      ),
      sections: [{ slot: PromptSlot.POLICIES, content: EXCEL_INSTRUCTIONS }],
    };
  }
}
