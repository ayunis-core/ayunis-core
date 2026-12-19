import { describe, expect, it } from 'vitest';

import type { Message, ToolSchema } from '@ayunis/inference';
import { ToolNameCodec } from '@ayunis/inference';

import {
  convertMessages as convertMessagesFn,
  convertTool as convertToolFn,
} from './convert-request';

// Passthrough map — name translation is covered by its own tests below.
const passthrough = new ToolNameCodec([]);
const convertMessages = (instructions: string, messages: Message[]) =>
  convertMessagesFn(instructions, messages, passthrough);
const convertTool = (tool: ToolSchema) => convertToolFn(tool, passthrough);

describe('convertTool', () => {
  it('maps a tool schema to an Ollama function tool with strict mode', () => {
    const tool: ToolSchema = {
      name: 'get_weather',
      description: 'Get the weather',
      parameters: { type: 'object', properties: { city: { type: 'string' } } },
    };
    const converted = convertTool(tool);
    expect(converted.type).toBe('function');
    expect(converted.function.name).toBe('get_weather');
    expect(converted.function.description).toBe('Get the weather');
    expect((converted.function as { strict?: boolean }).strict).toBe(true);
  });
});

describe('convertMessages', () => {
  it('prepends instructions as a leading system message', () => {
    const result = convertMessages('You are helpful', [
      { role: 'user', content: [{ type: 'text', text: 'Hi' }] },
    ]);
    expect(result[0]).toEqual({ role: 'system', content: 'You are helpful' });
    expect(result[1]).toMatchObject({ role: 'user', content: 'Hi' });
  });

  it('omits the system message when instructions are empty', () => {
    const result = convertMessages('', [
      { role: 'user', content: [{ type: 'text', text: 'Hi' }] },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].role).toBe('user');
  });

  it('emits resolved images as base64 strings on the user turn', () => {
    const result = convertMessages('', [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'What is this?' },
          { type: 'image', data: 'BASE64DATA', mediaType: 'image/png' },
        ],
      },
    ]);
    expect(result[0]).toMatchObject({
      role: 'user',
      content: 'What is this?',
      images: ['BASE64DATA'],
    });
  });

  it('maps assistant thinking and tool calls', () => {
    const messages: Message[] = [
      {
        role: 'assistant',
        content: [
          { type: 'thinking', thinking: 'hmm' },
          { type: 'text', text: 'Calling tool' },
          {
            type: 'tool_use',
            id: 'call_1',
            name: 'get_weather',
            input: { city: 'Berlin' },
          },
        ],
      },
    ];
    const result = convertMessages('', messages);
    expect(result[0]).toMatchObject({
      role: 'assistant',
      content: 'Calling tool',
      thinking: 'hmm',
      tool_calls: [
        { function: { name: 'get_weather', arguments: { city: 'Berlin' } } },
      ],
    });
  });

  it('maps each tool_result to its own tool message', () => {
    const messages: Message[] = [
      {
        role: 'tool_result',
        content: [
          {
            type: 'tool_result',
            toolCallId: 'call_1',
            toolName: 'get_weather',
            result: 'sunny',
          },
        ],
      },
    ];
    const result = convertMessages('', messages);
    expect(result).toEqual([{ role: 'tool', content: 'sunny' }]);
  });

  it('sends tool result images in one user message after the tool messages', () => {
    const messages: Message[] = [
      {
        role: 'tool_result',
        content: [
          {
            type: 'tool_result',
            toolCallId: 'call_1',
            toolName: 'check_artifact',
            result: 'Rendered without errors',
            images: [
              { type: 'image', data: 'aGVsbG8=', mediaType: 'image/png' },
            ],
          },
          {
            type: 'tool_result',
            toolCallId: 'call_2',
            toolName: 'search',
            result: 'ok',
          },
        ],
      },
    ];

    expect(convertMessages('', messages)).toEqual([
      { role: 'tool', content: 'Rendered without errors' },
      { role: 'tool', content: 'ok' },
      {
        role: 'user',
        content: 'Images returned by the check_artifact tool call call_1:',
        images: ['aGVsbG8='],
      },
    ]);
  });

  it('drops user turns with neither text nor images', () => {
    const result = convertMessages('', [{ role: 'user', content: [] }]);
    expect(result).toHaveLength(0);
  });
});

describe('wire-name encoding', () => {
  const codec = new ToolNameCodec([
    { name: 'notion.search', description: 'd', parameters: {} },
  ]);

  it('declares tools under their wire names', () => {
    expect(
      convertToolFn(
        { name: 'notion.search', description: 'd', parameters: {} },
        codec,
      ).function.name,
    ).toBe('notion_search');
  });

  it('translates tool_call names in assistant history', () => {
    const messages: Message[] = [
      {
        role: 'assistant',
        content: [
          { type: 'tool_use', id: 'c1', name: 'notion.search', input: {} },
        ],
      },
    ];
    const [assistant] = convertMessagesFn('', messages, codec);
    expect(assistant.tool_calls).toEqual([
      { function: { name: 'notion_search', arguments: {} } },
    ]);
  });
});
