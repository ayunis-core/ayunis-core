import type { Message, ToolUseContent } from '@ayunis/inference';
import { stripReplayedToolNulls } from './strip-replayed-tool-nulls';

const searchTool = {
  name: 'search_customers',
  description: 'Search customers',
  parameters: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      churnDate: { type: 'string', format: 'date' },
      note: { type: ['string', 'null'] },
    },
  },
};

function assistantMessageWithToolCall(
  toolName: string,
  input: Record<string, unknown>,
): Message {
  return {
    role: 'assistant',
    content: [{ type: 'tool_use', id: 'call-1', name: toolName, input }],
  };
}

function toolUseOf(message: Message): ToolUseContent {
  return message.content[0] as ToolUseContent;
}

describe('stripReplayedToolNulls', () => {
  it('strips schema-disallowed nulls from replayed tool-use input', () => {
    const message = assistantMessageWithToolCall('search_customers', {
      name: 'Stadt Ladenburg',
      churnDate: null,
    });

    const [result] = stripReplayedToolNulls([message], [searchTool]);

    expect(toolUseOf(result).input).toEqual({ name: 'Stadt Ladenburg' });
  });

  it('keeps nulls the schema allows', () => {
    const message = assistantMessageWithToolCall('search_customers', {
      name: 'x',
      note: null,
    });

    const [result] = stripReplayedToolNulls([message], [searchTool]);

    expect(toolUseOf(result).input).toEqual({ name: 'x', note: null });
  });

  it('does not mutate the given message', () => {
    const message = assistantMessageWithToolCall('search_customers', {
      churnDate: null,
    });

    stripReplayedToolNulls([message], [searchTool]);

    expect(toolUseOf(message).input).toEqual({ churnDate: null });
  });

  it('preserves the tool-call id and provider metadata on stripped copies', () => {
    const message: Message = {
      role: 'assistant',
      content: [
        {
          type: 'tool_use',
          id: 'call-7',
          name: 'search_customers',
          input: { churnDate: null },
          providerMetadata: { gemini: { thoughtSignature: 'sig-1' } },
        },
      ],
    };

    const [result] = stripReplayedToolNulls([message], [searchTool]);

    expect(result.content[0]).toEqual({
      type: 'tool_use',
      id: 'call-7',
      name: 'search_customers',
      input: {},
      providerMetadata: { gemini: { thoughtSignature: 'sig-1' } },
    });
  });

  it('returns the same message instance when nothing was stripped', () => {
    const message = assistantMessageWithToolCall('search_customers', {
      name: 'x',
    });

    const [result] = stripReplayedToolNulls([message], [searchTool]);

    expect(result).toBe(message);
  });

  it('leaves tool calls without a matching tool schema untouched', () => {
    const message = assistantMessageWithToolCall('unknown_tool', {
      field: null,
    });

    const [result] = stripReplayedToolNulls([message], [searchTool]);

    expect(result).toBe(message);
  });

  it('leaves non-assistant messages untouched', () => {
    const message: Message = {
      role: 'user',
      content: [{ type: 'text', text: 'hello' }],
    };

    const [result] = stripReplayedToolNulls([message], [searchTool]);

    expect(result).toBe(message);
  });

  it('returns the same array when no tools are provided', () => {
    const messages = [
      assistantMessageWithToolCall('search_customers', { churnDate: null }),
    ];

    expect(stripReplayedToolNulls(messages, [])).toBe(messages);
  });
});
