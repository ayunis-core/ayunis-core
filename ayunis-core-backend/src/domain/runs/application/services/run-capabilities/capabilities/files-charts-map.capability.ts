import { Injectable } from '@nestjs/common';
import { ToolUseMessageContent } from 'src/domain/messages/domain/message-contents/tool-use.message-content.entity';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { AssembleToolUseCase } from 'src/domain/tools/application/use-cases/assemble-tool/assemble-tool.use-case';
import { assembleTools } from 'src/domain/runs/application/util/run-capabilities/assemble-tools.util';
import type { RunCapabilityContext } from 'src/domain/runs/application/models/run-capabilities/run-capability-context.model';
import {
  PromptSlot,
  type CapabilityContribution,
  type RunCapability,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';

const CHART_TOOL_TYPES = [
  ToolType.BAR_CHART,
  ToolType.LINE_CHART,
  ToolType.PIE_CHART,
];

const FILE_USAGE = `<file_usage>
Use create_file for downloadable CSV, XML, JSON and plain-text (TXT) files, including requests such as "eine XML-Datei zum Download". Do not use create_document or markdown links for these files. Supply the complete content as a string, the format (csv, xml, json or txt), and a filename without extension. The file widget offers the download; you may continue your answer after creating it. For CSV reconciliation exports, include a header and the complete table in content. Include all individual rows, not only status counts or summaries. If you use code_execution to compute the result, print the complete CSV so you can pass it to create_file; internal processing paths are not download links. Use create_spreadsheet when the user wants an editable table or Excel export. Never claim a file was created without a successful tool call. Keep ordinary answers and code snippets inline unless the user requests a file.
</file_usage>`;

// Without the last sentence, GPT models end the turn right after the chart,
// and a run without a final text fails.
const CHART_USAGE = `<chart_usage>
Earlier charts in this chat were drawn with bar_chart, line_chart or pie_chart. Draw another one with these tools or as a visual in your answer. After calling one of these tools, always finish with a sentence about what the chart shows.
</chart_usage>`;

@Injectable()
export class FilesChartsMapCapability implements RunCapability {
  readonly id = 'files_charts_map';
  readonly description =
    'Create downloadable files (CSV, JSON, XML, TXT) and maps with markers or areas. Load it when the user asks for a map or a file to download (Karte, Datei, Download).';

  constructor(private readonly assembleToolUseCase: AssembleToolUseCase) {}

  /**
   * Models repeat the calls they see in the history, so a thread with a chart
   * call keeps the chart tools without having to load them. That is also why
   * the description, which only unloaded groups show, doesn't name charts.
   */
  isRequiredBy({ thread }: RunCapabilityContext): boolean {
    return hasChartCall(thread);
  }

  // The usage guidance is contributed even when the model cannot use tools;
  // the chat prompt has always carried it.
  async contribute(
    context: RunCapabilityContext,
  ): Promise<CapabilityContribution> {
    const sections = [{ slot: PromptSlot.TOOL_USAGE, content: FILE_USAGE }];
    if (!context.model.canUseTools) return { sections };
    const chartTools = hasChartCall(context.thread) ? CHART_TOOL_TYPES : [];
    if (chartTools.length > 0) {
      sections.push({ slot: PromptSlot.TOOL_USAGE, content: CHART_USAGE });
    }
    const tools = await assembleTools(this.assembleToolUseCase, [
      ToolType.CREATE_FILE,
      ...chartTools,
      ToolType.MAP,
    ]);
    return { tools, sections };
  }
}

/**
 * Whether an answer of the thread drew a chart with a tool, as answers did
 * before they had visuals. A compaction keeps the thread's messages, so it
 * doesn't change this.
 */
function hasChartCall({ messages }: Thread): boolean {
  const names = new Set<string>(CHART_TOOL_TYPES);
  return messages.some(({ content }) =>
    content.some(
      (part) => part instanceof ToolUseMessageContent && names.has(part.name),
    ),
  );
}
