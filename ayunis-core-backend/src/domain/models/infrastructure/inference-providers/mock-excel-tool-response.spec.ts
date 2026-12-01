import type { ProviderChunk, ProviderRequest } from '@ayunis/inference';
import { mockExcelToolResponse } from './mock-excel-tool-response';

const prompt = 'Summarize the selected Excel range.';
const tool = {
  name: 'excel__read_range',
  description: 'Read a range.',
  parameters: { type: 'object' as const, properties: {} },
};
const createSpreadsheetPrompt = 'Create a spreadsheet proposal in Excel.';
const transformSpreadsheetPrompt = 'Categorize the selected Excel range.';
const createSpreadsheetTool = {
  name: 'create_spreadsheet',
  description: 'Create a spreadsheet.',
  parameters: { type: 'object' as const, properties: {} },
};
const userMessage = {
  role: 'user' as const,
  content: [{ type: 'text' as const, text: prompt }],
};

async function collect(stream: AsyncIterable<ProviderChunk> | null) {
  if (!stream) return [];
  const chunks: ProviderChunk[] = [];
  for await (const chunk of stream) chunks.push(chunk);
  return chunks;
}

describe('mockExcelToolResponse', () => {
  it('creates a deterministic spreadsheet proposal when that tool is offered', async () => {
    const response = await collect(
      mockExcelToolResponse(
        {
          instructions: '',
          messages: [
            {
              role: 'user',
              content: [{ type: 'text', text: createSpreadsheetPrompt }],
            },
          ],
          tools: [createSpreadsheetTool],
        },
        createSpreadsheetPrompt,
      ),
    );

    expect(response.at(-1)?.toolCallDeltas?.[0]).toMatchObject({
      name: 'create_spreadsheet',
      argumentsDelta: JSON.stringify({
        title: 'Department overview',
        columns: ['Department', 'Total', 'Forecast'],
        rows: [
          ['Planning', 42, '=B2*2'],
          ['Building', 18, '=B3*2'],
        ],
      }),
    });
  });

  it('requests the current selection when the Excel read tool is offered', async () => {
    const response = await collect(
      mockExcelToolResponse(
        { instructions: '', messages: [userMessage], tools: [tool] },
        prompt,
      ),
    );

    expect(response.at(-1)?.toolCallDeltas?.[0]).toMatchObject({
      name: 'excel__read_range',
      argumentsDelta: JSON.stringify({ target: 'selection' }),
    });
  });

  it('answers from the range result posted by the pane', async () => {
    const result = JSON.stringify({
      worksheetName: 'Overview',
      address: 'Overview!A1:B2',
      dimensions: { rows: 2, columns: 2, cells: 4 },
    });
    const request: ProviderRequest = {
      instructions: '',
      tools: [tool],
      messages: [
        userMessage,
        {
          role: 'tool_result',
          content: [
            {
              type: 'tool_result',
              toolCallId: 'mock-excel-read-call',
              toolName: 'excel__read_range',
              result,
            },
          ],
        },
      ],
    };

    const response = await collect(mockExcelToolResponse(request, prompt));

    expect(response.at(-1)?.textDelta).toBe(
      'excel-summary::Overview!A1:B2::4 cells',
    );
  });

  it('carries the exact read snapshot into a deterministic transformation proposal', async () => {
    const initial = await collect(
      mockExcelToolResponse(
        {
          instructions: '',
          messages: [
            {
              role: 'user',
              content: [{ type: 'text', text: transformSpreadsheetPrompt }],
            },
          ],
          tools: [tool, createSpreadsheetTool],
        },
        transformSpreadsheetPrompt,
      ),
    );
    expect(initial.at(-1)?.toolCallDeltas?.[0]).toMatchObject({
      name: 'excel__read_range',
      argumentsDelta: JSON.stringify({ target: 'selection' }),
    });

    const afterRead = await collect(
      mockExcelToolResponse(
        {
          instructions: '',
          messages: [
            {
              role: 'user',
              content: [{ type: 'text', text: transformSpreadsheetPrompt }],
            },
            {
              role: 'tool_result',
              content: [
                {
                  type: 'tool_result',
                  toolCallId: 'mock-excel-transform-read-call',
                  toolName: 'excel__read_range',
                  result: JSON.stringify({ sourceSnapshotId: 'snapshot-1' }),
                },
              ],
            },
          ],
          tools: [tool, createSpreadsheetTool],
        },
        transformSpreadsheetPrompt,
      ),
    );
    expect(afterRead.at(-1)?.toolCallDeltas?.[0]).toMatchObject({
      name: 'create_spreadsheet',
      argumentsDelta: JSON.stringify({
        title: 'Categorized departments',
        columns: [
          'Department',
          'Total',
          'Approved',
          'Text',
          'Check',
          'Office',
          'Region',
          'Priority',
          'Category',
        ],
        rows: [
          [
            'Planning',
            42,
            true,
            'TRUE',
            '=C2',
            'HQ',
            'North',
            'High',
            '=IF(B2>40,"Administration","Operations")',
          ],
          [
            'Building',
            18,
            false,
            '01067',
            '=C3',
            'Branch',
            'South',
            'Low',
            'Operations',
          ],
        ],
        source_snapshot_id: 'snapshot-1',
      }),
    });
  });
});
