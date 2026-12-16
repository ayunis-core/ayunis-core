import type { Message } from '@ayunis/inference';
import { ToolNameCodec } from '@ayunis/inference';
import { describe, expect, it } from 'vitest';

import {
  convertMessages as convertMessagesFn,
  convertTool as convertToolFn,
  convertToolChoice as convertToolChoiceFn,
} from './convert-request';

// Passthrough map — name translation is covered by its own tests below.
const passthrough = new ToolNameCodec([]);
const convertMessages = (messages: Message[]) =>
  convertMessagesFn(messages, passthrough);
const convertTool = (tool: Parameters<typeof convertToolFn>[0]) =>
  convertToolFn(tool, passthrough);
const convertToolChoice = (choice: Parameters<typeof convertToolChoiceFn>[0]) =>
  convertToolChoiceFn(choice, passthrough);

describe('convertTool', () => {
  it('maps the schema to Anthropic input_schema', () => {
    expect(
      convertTool({
        name: 'search',
        description: 'Searches',
        parameters: { type: 'object', properties: {} },
      }),
    ).toEqual({
      name: 'search',
      description: 'Searches',
      input_schema: { type: 'object', properties: {} },
    });
  });

  it('normalizes MCP-style schemas that Anthropic would reject', () => {
    expect(
      convertTool({
        name: 'search',
        description: 'Searches',
        parameters: { properties: { q: { type: 'string' } } },
      }),
    ).toEqual({
      name: 'search',
      description: 'Searches',
      input_schema: { type: 'object', properties: { q: { type: 'string' } } },
    });
  });
});

describe('convertToolChoice', () => {
  it('maps auto, required, and specific tool', () => {
    expect(convertToolChoice('auto')).toEqual({ type: 'auto' });
    expect(convertToolChoice('required')).toEqual({ type: 'any' });
    expect(convertToolChoice({ tool: 'search' })).toEqual({
      type: 'tool',
      name: 'search',
    });
  });
});

describe('convertMessages', () => {
  it('converts a user/assistant/tool_result conversation', () => {
    const messages: Message[] = [
      { role: 'user', content: [{ type: 'text', text: 'Find agents' }] },
      {
        role: 'assistant',
        content: [
          { type: 'text', text: 'Searching.' },
          {
            type: 'tool_use',
            id: 'toolu_1',
            name: 'search',
            input: { q: 'agents' },
          },
        ],
      },
      {
        role: 'tool_result',
        content: [
          {
            type: 'tool_result',
            toolCallId: 'toolu_1',
            toolName: 'search',
            result: '3 results',
          },
        ],
      },
    ];

    expect(convertMessages(messages)).toEqual([
      { role: 'user', content: [{ type: 'text', text: 'Find agents' }] },
      {
        role: 'assistant',
        content: [
          { type: 'text', text: 'Searching.' },
          {
            type: 'tool_use',
            id: 'toolu_1',
            name: 'search',
            input: { q: 'agents' },
          },
        ],
      },
      {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'toolu_1',
            content: '3 results',
          },
        ],
      },
    ]);
  });

  it('merges consecutive non-assistant messages into one user turn', () => {
    const messages: Message[] = [
      {
        role: 'tool_result',
        content: [
          {
            type: 'tool_result',
            toolCallId: 'toolu_1',
            toolName: 'search',
            result: 'ok',
          },
        ],
      },
      { role: 'user', content: [{ type: 'text', text: 'Continue' }] },
    ];

    const converted = convertMessages(messages);
    expect(converted).toHaveLength(1);
    expect(converted[0].role).toBe('user');
    expect(converted[0].content).toHaveLength(2);
  });

  it('marks errored tool results with is_error', () => {
    const messages: Message[] = [
      {
        role: 'tool_result',
        content: [
          {
            type: 'tool_result',
            toolCallId: 'toolu_1',
            toolName: 'search',
            result: 'not found',
            isError: true,
          },
        ],
      },
    ];

    expect(convertMessages(messages)[0].content).toEqual([
      {
        type: 'tool_result',
        tool_use_id: 'toolu_1',
        content: 'not found',
        is_error: true,
      },
    ]);
  });

  it('sends tool result images inside the tool_result block', () => {
    const messages: Message[] = [
      {
        role: 'tool_result',
        content: [
          {
            type: 'tool_result',
            toolCallId: 'toolu_1',
            toolName: 'check_artifact',
            result: 'Rendered without errors',
            images: [
              { type: 'image', data: 'aGVsbG8=', mediaType: 'image/png' },
            ],
          },
          {
            type: 'tool_result',
            toolCallId: 'toolu_2',
            toolName: 'check_artifact',
            result: '',
            images: [
              { type: 'image', data: 'd29ybGQ=', mediaType: 'image/jpeg' },
            ],
          },
        ],
      },
    ];

    expect(convertMessages(messages)).toEqual([
      {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'toolu_1',
            content: [
              { type: 'text', text: 'Rendered without errors' },
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: 'image/png',
                  data: 'aGVsbG8=',
                },
              },
            ],
          },
          {
            type: 'tool_result',
            tool_use_id: 'toolu_2',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: 'image/jpeg',
                  data: 'd29ybGQ=',
                },
              },
            ],
          },
        ],
      },
    ]);
  });

  it('drops assistant turns whose content converts to nothing', () => {
    const messages: Message[] = [
      { role: 'user', content: [{ type: 'text', text: 'Hi' }] },
      {
        role: 'assistant',
        content: [
          { type: 'thinking', thinking: 'unsigned', id: null, signature: null },
        ],
      },
      { role: 'user', content: [{ type: 'text', text: 'Still there?' }] },
    ];

    const converted = convertMessages(messages);
    expect(converted).toHaveLength(1);
    expect(converted[0].role).toBe('user');
    expect(converted[0].content).toHaveLength(2);
  });

  it('maps image content to a base64 image block', () => {
    const messages: Message[] = [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'What is this?' },
          { type: 'image', data: 'aGVsbG8=', mediaType: 'image/png' },
        ],
      },
    ];

    expect(convertMessages(messages)[0].content).toEqual([
      { type: 'text', text: 'What is this?' },
      {
        type: 'image',
        source: { type: 'base64', media_type: 'image/png', data: 'aGVsbG8=' },
      },
    ]);
  });

  it('replays signed thinking blocks and drops unsigned ones', () => {
    const messages: Message[] = [
      {
        role: 'assistant',
        content: [
          { type: 'thinking', thinking: 'unsigned', id: null, signature: null },
          {
            type: 'thinking',
            thinking: 'signed',
            id: null,
            signature: 'sig-1',
          },
          { type: 'text', text: 'Answer' },
        ],
      },
    ];

    expect(convertMessages(messages)[0].content).toEqual([
      { type: 'thinking', thinking: 'signed', signature: 'sig-1' },
      { type: 'text', text: 'Answer' },
    ]);
  });

  it('throws when a non-empty history reduces to no messages', () => {
    const messages: Message[] = [
      {
        role: 'assistant',
        content: [
          { type: 'thinking', thinking: 'unsigned', id: null, signature: null },
        ],
      },
    ];

    expect(() => convertMessages(messages)).toThrow(
      'all messages converted to empty content',
    );
  });

  it('returns an empty array for an empty history', () => {
    expect(convertMessages([])).toEqual([]);
  });
});

describe('wire-name encoding', () => {
  const codec = new ToolNameCodec([
    { name: 'notion.search', description: 'd', parameters: {} },
  ]);

  it('declares tools under their wire names', () => {
    expect(
      convertToolFn(
        {
          name: 'notion.search',
          description: 'd',
          parameters: { type: 'object' },
        },
        codec,
      ).name,
    ).toBe('notion_search');
  });

  it('translates tool_use names in assistant history', () => {
    const messages: Message[] = [
      {
        role: 'assistant',
        content: [
          { type: 'tool_use', id: 'toolu_1', name: 'notion.search', input: {} },
        ],
      },
    ];
    const [assistant] = convertMessagesFn(messages, codec);
    expect(assistant.content).toEqual([
      { type: 'tool_use', id: 'toolu_1', name: 'notion_search', input: {} },
    ]);
  });

  it('translates a specific tool choice', () => {
    expect(convertToolChoiceFn({ tool: 'notion.search' }, codec)).toEqual({
      type: 'tool',
      name: 'notion_search',
    });
  });
});
