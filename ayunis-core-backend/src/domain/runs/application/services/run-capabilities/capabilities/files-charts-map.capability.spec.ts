import type { UUID } from 'crypto';
import { TextMessageContent } from 'src/domain/messages/domain/message-contents/text-message-content.entity';
import { ToolUseMessageContent } from 'src/domain/messages/domain/message-contents/tool-use.message-content.entity';
import { AssistantMessage } from 'src/domain/messages/domain/messages/assistant-message.entity';
import { ThreadCompaction } from 'src/domain/threads/domain/thread-compaction.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { PromptSlot } from 'src/domain/runs/application/models/run-capabilities/run-capability.model';
import {
  aCapabilityContext,
  aThread,
  createAssembleToolUseCase,
  promptText,
  sectionsIn,
  toolNames,
} from 'src/domain/runs/testing/run-capability.fixture';
import { FilesChartsMapCapability } from './files-charts-map.capability';

const THREAD_ID = '55555555-5555-4555-8555-555555555555' as UUID;

describe('FilesChartsMapCapability', () => {
  const capability = new FilesChartsMapCapability(createAssembleToolUseCase());

  it('offers files and maps, but no chart tools, in a chat without a chart call', async () => {
    const context = aCapabilityContext();

    expect(toolNames(await capability.contribute(context))).toEqual([
      ToolType.CREATE_FILE,
      ToolType.MAP,
    ]);
    expect(capability.isRequiredBy(context)).toBe(false);
  });

  it('keeps the chart tools, without loading, in a chat whose chart call was summarized', async () => {
    const [chart, later] = [
      new ToolUseMessageContent('call-1', ToolType.PIE_CHART, {}),
      new TextMessageContent('Gern.'),
    ].map(
      (content) =>
        new AssistantMessage({ threadId: THREAD_ID, content: [content] }),
    );
    const context = aCapabilityContext({
      thread: aThread({
        id: THREAD_ID,
        messages: [chart, later],
        compaction: new ThreadCompaction({
          threadId: THREAD_ID,
          summary: 'Der Haushalt wurde als Diagramm gezeigt.',
          lastCompactedMessageId: chart.id,
        }),
      }),
    });

    const contribution = await capability.contribute(context);
    expect(toolNames(contribution)).toEqual([
      ToolType.CREATE_FILE,
      ToolType.BAR_CHART,
      ToolType.LINE_CHART,
      ToolType.PIE_CHART,
      ToolType.MAP,
    ]);
    expect(capability.isRequiredBy(context)).toBe(true);
    // GPT models otherwise end the turn after the chart, which fails the run.
    expect(promptText(contribution)).toContain('always finish with a sentence');
  });

  it('routes downloadable text files to create_file with complete content', async () => {
    const [usage] = sectionsIn(
      await capability.contribute(aCapabilityContext()),
      PromptSlot.TOOL_USAGE,
    );

    expect(usage).toContain(
      'Use create_file for downloadable CSV, XML, JSON and plain-text (TXT) files',
    );
    expect(usage).toContain(
      'Do not use create_document or markdown links for these files',
    );
    expect(usage).toContain('Include all individual rows');
    expect(usage).toContain('internal processing paths are not download links');
  });

  it('keeps the file guidance but offers no tools when the model cannot use tools', async () => {
    const contribution = await capability.contribute(
      aCapabilityContext({ canUseTools: false }),
    );

    expect(contribution.tools).toBeUndefined();
    expect(sectionsIn(contribution, PromptSlot.TOOL_USAGE)).toHaveLength(1);
  });
});
