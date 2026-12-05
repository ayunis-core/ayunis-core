import type { Message } from '@ayunis/inference';
import { ModelToolChoice } from 'src/domain/models/domain/value-objects/model-tool-choice.enum';
import type { ToolSchema } from 'src/domain/models/domain/value-objects/tool-schema';
import { toProviderRequest } from './provider-request.mapper';

function userText(text: string): Message {
  return { role: 'user', content: [{ type: 'text', text }] };
}

const tool: ToolSchema = {
  name: 'get_weather',
  description: 'Get the weather',
  parameters: { type: 'object', properties: {} },
};

describe('toProviderRequest', () => {
  it('uses the system prompt as instructions and maps tools', () => {
    const request = toProviderRequest({
      messages: [userText('hi')],
      systemPrompt: 'be helpful',
      tools: [tool],
    });
    expect(request.instructions).toBe('be helpful');
    expect(request.tools).toEqual([
      {
        name: 'get_weather',
        description: 'Get the weather',
        parameters: { type: 'object', properties: {} },
      },
    ]);
    expect(request.messages).toEqual([userText('hi')]);
  });

  it('makes message text and tool payloads safe for strict JSON providers', () => {
    const request = toProviderRequest({
      messages: [
        userText('Haushalt \uD83D'),
        {
          role: 'assistant',
          content: [
            {
              type: 'tool_use',
              id: 'call-1',
              name: 'get_weather',
              input: { city: 'Berlin \uD83D' },
            },
          ],
        },
        {
          role: 'tool_result',
          content: [
            {
              type: 'tool_result',
              toolCallId: 'call-1',
              toolName: 'get_weather',
              result: 'sonnig \uD83D',
            },
          ],
        },
      ],
      tools: [tool],
    });

    expect(request.messages).toEqual([
      userText('Haushalt \uFFFD'),
      {
        role: 'assistant',
        content: [
          {
            type: 'tool_use',
            id: 'call-1',
            name: 'get_weather',
            input: { city: 'Berlin \uFFFD' },
          },
        ],
      },
      {
        role: 'tool_result',
        content: [
          {
            type: 'tool_result',
            toolCallId: 'call-1',
            toolName: 'get_weather',
            result: 'sonnig \uFFFD',
          },
        ],
      },
    ]);
  });

  it('defaults instructions to an empty string when no system prompt', () => {
    const request = toProviderRequest({
      messages: [userText('hi')],
      tools: [],
    });
    expect(request.instructions).toBe('');
  });

  it('omits toolChoice when not provided', () => {
    const request = toProviderRequest({
      messages: [userText('hi')],
      tools: [tool],
    });
    expect(request.toolChoice).toBeUndefined();
  });

  it('omits toolChoice when no tools are offered', () => {
    const request = toProviderRequest({
      messages: [userText('hi')],
      tools: [],
      toolChoice: ModelToolChoice.AUTO,
    });
    expect(request.toolChoice).toBeUndefined();
  });

  it('maps AUTO and REQUIRED tool choices', () => {
    const auto = toProviderRequest({
      messages: [userText('hi')],
      tools: [tool],
      toolChoice: ModelToolChoice.AUTO,
    });
    expect(auto.toolChoice).toBe('auto');

    const required = toProviderRequest({
      messages: [userText('hi')],
      tools: [tool],
      toolChoice: ModelToolChoice.REQUIRED,
    });
    expect(required.toolChoice).toBe('required');
  });

  it('maps a non-enum string to a named-tool choice', () => {
    const request = toProviderRequest({
      messages: [userText('hi')],
      tools: [tool],
      toolChoice: 'get_weather' as ModelToolChoice,
    });
    expect(request.toolChoice).toEqual({ tool: 'get_weather' });
  });
});
