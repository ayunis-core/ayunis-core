import { OpenAIRequestMapper } from './openai-request.mapper';
import { OpenAIInvalidRequestError } from 'src/domain/openai-compat/application/openai-compat.errors';
import type { OpenAIChatCompletionRequest } from 'src/domain/openai-compat/application/models/openai-request.model';

describe('OpenAIRequestMapper', () => {
  const mapper = new OpenAIRequestMapper();

  describe('array-of-parts content', () => {
    it('folds text parts into a single string for user messages', () => {
      const request: OpenAIChatCompletionRequest = {
        model: 'gpt-4o',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Hello, ' },
              { type: 'text', text: 'world!' },
            ],
          },
        ],
      };

      const { messages } = mapper.toInferenceMessages(request);

      expect(messages).toEqual([
        { role: 'user', content: [{ type: 'text', text: 'Hello, world!' }] },
      ]);
    });

    it('accepts array-of-parts on system messages', () => {
      const request: OpenAIChatCompletionRequest = {
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: [{ type: 'text', text: 'You are helpful.' }],
          },
          { role: 'user', content: 'Hi' },
        ],
      };

      const { systemPrompt } = mapper.toInferenceMessages(request);

      expect(systemPrompt).toBe('You are helpful.');
    });

    it('accepts array-of-parts on tool result messages', () => {
      const request: OpenAIChatCompletionRequest = {
        model: 'gpt-4o',
        messages: [
          {
            role: 'assistant',
            content: null,
            tool_calls: [
              {
                id: 'call_1',
                type: 'function',
                function: { name: 'lookup', arguments: '{}' },
              },
            ],
          },
          {
            role: 'tool',
            tool_call_id: 'call_1',
            content: [{ type: 'text', text: 'result-body' }],
          },
        ],
      };

      const { messages } = mapper.toInferenceMessages(request);

      expect(messages).toEqual([
        {
          role: 'assistant',
          content: [
            { type: 'tool_use', id: 'call_1', name: 'lookup', input: {} },
          ],
        },
        {
          role: 'tool_result',
          content: [
            {
              type: 'tool_result',
              toolCallId: 'call_1',
              toolName: 'lookup',
              result: 'result-body',
            },
          ],
        },
      ]);
    });

    it('rejects non-text parts with a descriptive error', () => {
      const request: OpenAIChatCompletionRequest = {
        model: 'gpt-4o',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Look at this:' },
              {
                type: 'image_url',
                image_url: { url: 'https://example.com/cat.png' },
              },
            ],
          },
        ],
      };

      expect(() => mapper.toInferenceMessages(request)).toThrow(
        OpenAIInvalidRequestError,
      );
      expect(() => mapper.toInferenceMessages(request)).toThrow(/image_url/);
    });
  });

  describe("role: 'developer'", () => {
    it("folds 'developer' messages into the system prompt", () => {
      const request: OpenAIChatCompletionRequest = {
        model: 'o1-mini',
        messages: [
          { role: 'developer', content: 'Reason step by step.' },
          { role: 'user', content: 'What is 2+2?' },
        ],
      };

      const { systemPrompt, messages } = mapper.toInferenceMessages(request);

      expect(systemPrompt).toBe('Reason step by step.');
      expect(messages).toEqual([
        { role: 'user', content: [{ type: 'text', text: 'What is 2+2?' }] },
      ]);
    });

    it("concatenates 'system' and 'developer' prompts in order", () => {
      const request: OpenAIChatCompletionRequest = {
        model: 'o1-mini',
        messages: [
          { role: 'system', content: 'You are helpful.' },
          { role: 'developer', content: 'Use chain-of-thought.' },
          { role: 'user', content: 'Hi' },
        ],
      };

      const { systemPrompt } = mapper.toInferenceMessages(request);

      expect(systemPrompt).toBe('You are helpful.\n\nUse chain-of-thought.');
    });
  });

  describe('lenient empty content', () => {
    it('accepts an empty-string user message', () => {
      const request: OpenAIChatCompletionRequest = {
        model: 'gpt-4o',
        messages: [{ role: 'user', content: '' }],
      };

      const { messages } = mapper.toInferenceMessages(request);

      expect(messages).toEqual([
        { role: 'user', content: [{ type: 'text', text: '' }] },
      ]);
    });

    it('accepts an assistant placeholder with no text and no tool_calls', () => {
      const request: OpenAIChatCompletionRequest = {
        model: 'gpt-4o',
        messages: [
          { role: 'user', content: 'Hi' },
          { role: 'assistant', content: null },
          { role: 'user', content: 'Are you there?' },
        ],
      };

      const { messages } = mapper.toInferenceMessages(request);

      expect(messages).toHaveLength(3);
      expect(messages[1]).toEqual({
        role: 'assistant',
        content: [{ type: 'text', text: '' }],
      });
    });
  });
});
