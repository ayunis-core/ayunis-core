import type { ProviderChunk, ProviderRequest } from '@ayunis/inference';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { mockImageEditResponse } from './mock-image-edit-response';
import { MockInferenceProviderFactory } from './mock.inference-provider';
import { mockRoutineNotification } from './mock-notification-responses';

const model = new LanguageModel({
  name: 'claude-sonnet-4-6',
  aliases: ['claude-sonnet-4-6'],
  provider: ModelProvider.BEDROCK,
  displayName: 'Claude Sonnet 4.6',
  canStream: true,
  canUseTools: true,
  isReasoning: false,
  canVision: true,
  contextWindowSize: 128_000,
  isArchived: false,
});

const sourceId = '123e4567-e89b-12d3-a456-426614174001';
const chunkId = '123e4567-e89b-12d3-a456-426614174002';

const request: ProviderRequest = {
  instructions: '',
  messages: [
    {
      role: 'user',
      content: [
        {
          type: 'text',
          text: 'E2E trigger malformed completed tool call',
        },
      ],
    },
  ],
  tools: [],
};

async function collect(stream: AsyncIterable<ProviderChunk>) {
  const chunks: ProviderChunk[] = [];
  for await (const chunk of stream) chunks.push(chunk);
  return chunks;
}

describe('MockInferenceProviderFactory runtime provider', () => {
  it('finishes a routine run whose task carries the routine E2E trigger', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const response = await collect(
      provider.stream({
        ...request,
        messages: [
          {
            role: 'user',
            content: [{ type: 'text', text: 'E2E finish routine: Amtsblatt' }],
          },
        ],
        tools: [
          {
            name: 'finish_routine',
            description: 'End this routine run.',
            parameters: { type: 'object', properties: {} },
          },
        ],
      }),
    );

    expect(response.at(-1)).toMatchObject({
      toolCallDeltas: [expect.objectContaining({ name: 'finish_routine' })],
      finishReason: 'tool_calls',
    });
  });

  describe('notifying routine E2E trigger', () => {
    const routineTools = [
      {
        name: 'send_notification',
        description: 'Send a notification.',
        parameters: { type: 'object' as const, properties: {} },
      },
      {
        name: 'finish_routine',
        description: 'End this routine run.',
        parameters: { type: 'object' as const, properties: {} },
      },
    ];
    const task = {
      role: 'user' as const,
      content: [
        { type: 'text' as const, text: 'E2E notify routine: Amtsblatt' },
      ],
    };

    it('sends a notification first', async () => {
      const provider = new MockInferenceProviderFactory().resolveProvider(
        model,
      );
      const response = await collect(
        provider.stream({ ...request, messages: [task], tools: routineTools }),
      );

      const call = response.at(-1)?.toolCallDeltas?.[0];
      expect(call?.name).toBe('send_notification');
      expect(JSON.parse(call?.argumentsDelta ?? '{}')).toEqual(
        mockRoutineNotification('E2E notify routine: Amtsblatt'),
      );
      expect(
        mockRoutineNotification('E2E notify routine: Amtsblatt'),
      ).toMatchObject({
        headline: 'Neue Verordnung: Amtsblatt',
      });
    });

    it('finishes the routine once the notification was sent', async () => {
      const provider = new MockInferenceProviderFactory().resolveProvider(
        model,
      );
      const response = await collect(
        provider.stream({
          ...request,
          messages: [
            task,
            {
              role: 'assistant',
              content: [
                {
                  type: 'tool_call',
                  id: 'mock-send-notification',
                  name: 'send_notification',
                  input: mockRoutineNotification(
                    'E2E notify routine: Amtsblatt',
                  ),
                },
              ],
            },
            {
              role: 'tool_result',
              content: [
                {
                  type: 'tool_result',
                  toolCallId: 'mock-send-notification',
                  toolName: 'send_notification',
                  result: 'sent',
                },
              ],
            },
          ],
          tools: routineTools,
        } as ProviderRequest),
      );

      expect(response.at(-1)?.toolCallDeltas?.[0]?.name).toBe('finish_routine');
    });
  });

  it('quotes the headline of the notification a chat is about from the system prompt', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const response = await collect(
      provider.stream({
        ...request,
        instructions:
          '<notification_under_discussion>\n<headline>Neue Verordnung zur Grundsteuer</headline>\n</notification_under_discussion>',
        messages: [
          {
            role: 'user',
            content: [{ type: 'text', text: 'E2E quote notification' }],
          },
        ],
      }),
    );

    expect(response.map((chunk) => chunk.textDelta ?? '').join('')).toBe(
      'notification::Neue Verordnung zur Grundsteuer',
    );
  });

  it('answers the routine E2E trigger with text when finish_routine is unavailable', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const response = await collect(
      provider.stream({
        ...request,
        messages: [
          {
            role: 'user',
            content: [{ type: 'text', text: 'E2E finish routine: Amtsblatt' }],
          },
        ],
      }),
    );

    expect(response.some((chunk) => chunk.toolCallDeltas)).toBe(false);
  });

  it('requests an image edit with the uploaded reference for the mobile E2E journey', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const response = await collect(
      provider.stream({
        ...request,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: 'E2E edit uploaded image' },
              { type: 'text', text: `[image ref: ${sourceId}:0]` },
            ],
          },
        ],
      }),
    );
    expect(response[0].toolCallDeltas?.[0]).toMatchObject({
      name: 'generate_image',
      argumentsDelta: JSON.stringify({
        prompt: 'Coloring page from mobile photo',
        reference_uploaded_image_ids: [`${sourceId}:0`],
      }),
    });
  });

  it('reports usage when the image-edit tool result completes the turn', async () => {
    const stream = mockImageEditResponse(
      {
        ...request,
        messages: [
          {
            role: 'user',
            content: [{ type: 'text', text: `[image ref: ${sourceId}:0]` }],
          },
          {
            role: 'tool_result',
            content: [
              {
                type: 'tool_result',
                toolCallId: 'mock-image-edit',
                toolName: 'generate_image',
                result: 'done',
              },
            ],
          },
        ],
      },
      'E2E edit uploaded image',
    );
    expect(await collect(stream!)).toEqual([
      {
        textDelta: 'image-edited::continued',
        finishReason: 'stop',
        usage: { inputTokens: 0, outputTokens: 0 },
      },
    ]);
  });

  it('paces the image-edit mock before completing a tool call', async () => {
    jest.useFakeTimers();
    try {
      const stream = mockImageEditResponse(
        {
          ...request,
          messages: [
            {
              role: 'user',
              content: [{ type: 'text', text: `[image ref: ${sourceId}:0]` }],
            },
          ],
        },
        'E2E edit uploaded image',
      );
      const settled = jest.fn();
      const next = stream![Symbol.asyncIterator]().next();
      void next.then(settled);
      await jest.advanceTimersByTimeAsync(0);
      expect(settled).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(40);
      expect((await next).value).toMatchObject({ finishReason: 'tool_calls' });
    } finally {
      jest.useRealTimers();
    }
  });

  it('recovers on the next model attempt after a malformed tool call', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);

    const malformed = await collect(provider.stream(request));
    const recovered = await collect(provider.stream(request));

    expect(malformed).toEqual([
      {
        toolCallDeltas: [
          {
            index: 0,
            id: 'mock-malformed-call',
            name: 'create_document',
            argumentsDelta: '{"title":"Unvollständiger Bericht"',
          },
        ],
      },
      {
        finishReason: 'stop',
        usage: { inputTokens: 0, outputTokens: 0 },
      },
    ]);
    expect(recovered.map((chunk) => chunk.textDelta).join('')).toBe(
      'recovered::bedrock::claude-sonnet-4-6',
    );
    expect(recovered.at(-1)?.usage).toEqual({
      inputTokens: 0,
      outputTokens: 0,
    });
  });

  it('names a tool and holds its arguments until the run is cancelled', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const controller = new AbortController();
    const iterator = provider
      .stream({
        ...request,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: 'E2E trigger slow tool preparation' },
            ],
          },
        ],
        signal: controller.signal,
      })
      [Symbol.asyncIterator]();

    const first = await iterator.next();
    expect(first.value).toEqual({
      toolCallDeltas: [
        { index: 0, id: 'mock-tool-preparation', name: 'create_document' },
      ],
    });
    const held = iterator.next();
    const pending = Symbol('pending');
    await expect(
      Promise.race([held, new Promise((r) => setImmediate(() => r(pending)))]),
    ).resolves.toBe(pending);

    controller.abort();
    expect((await held).value).toMatchObject({ finishReason: 'tool_calls' });
  });

  it('requests code execution with the source IDs from the authorization E2E trigger', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const sourceIds = [sourceId, chunkId];
    const codeExecutionRequest: ProviderRequest = {
      ...request,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `E2E code execution sources: ${JSON.stringify(sourceIds)}`,
            },
          ],
        },
      ],
    };

    const response = await collect(provider.stream(codeExecutionRequest));
    const toolCall = response[0].toolCallDeltas?.[0];

    expect(toolCall?.name).toBe('code_execution');
    expect(JSON.parse(toolCall?.argumentsDelta ?? '')).toEqual({
      code: [
        'from pathlib import Path',
        ...sourceIds.map(
          (id) => `print(Path('/execution/files/${id}.csv').read_text())`,
        ),
      ].join('\n'),
      dataSourceIds: sourceIds,
    });
  });

  it('starts a new code execution after a completed earlier turn', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const nextSourceId = chunkId;
    const response = await collect(
      provider.stream({
        ...request,
        messages: [
          request.messages[0],
          {
            role: 'tool_result',
            content: [
              {
                type: 'tool_result',
                toolCallId: 'mock-code-execution',
                toolName: 'code_execution',
                result: 'earlier result',
              },
            ],
          },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `E2E code execution sources: ${JSON.stringify([nextSourceId])}`,
              },
            ],
          },
        ],
      }),
    );

    expect(response[0].toolCallDeltas?.[0]).toMatchObject({
      name: 'code_execution',
      argumentsDelta: expect.stringContaining(nextSourceId),
    });
  });

  it('requests the first available source for the citation E2E trigger', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const citationRequest: ProviderRequest = {
      ...request,
      instructions: `<available_files><file id="${sourceId}" name="Mobility plan.txt" /></available_files>`,
      messages: [
        {
          role: 'user',
          content: [{ type: 'text', text: 'E2E cite first source' }],
        },
      ],
      tools: [
        {
          name: 'source_query',
          description: 'Search a source',
          parameters: {
            type: 'object',
            properties: {
              sourceIds: {
                type: 'array',
                items: { type: 'string', enum: [sourceId] },
              },
              queries: { type: 'array', items: { type: 'string' } },
            },
          },
        },
      ],
    };

    const response = await collect(provider.stream(citationRequest));

    expect(response).toEqual([
      {
        toolCallDeltas: [
          {
            index: 0,
            id: 'mock-source-citation-call',
            name: 'source_query',
            argumentsDelta: JSON.stringify({
              sourceIds: [sourceId],
              queries: ['source citation evidence'],
            }),
          },
        ],
        finishReason: 'tool_calls',
        usage: { inputTokens: 0, outputTokens: 0 },
      },
    ]);
  });

  it('activates the first available skill when it is the only source context', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const citationRequest: ProviderRequest = {
      ...request,
      messages: [
        {
          role: 'user',
          content: [{ type: 'text', text: 'E2E cite first source' }],
        },
      ],
      tools: [
        {
          name: 'activate_skill',
          description: 'Activate a skill',
          parameters: {
            type: 'object',
            properties: {
              skill_slug: { type: 'string', enum: ['user__citation-skill'] },
            },
          },
        },
      ],
    };

    const response = await collect(provider.stream(citationRequest));

    expect(response).toEqual([
      {
        toolCallDeltas: [
          {
            index: 0,
            id: 'mock-source-citation-call',
            name: 'activate_skill',
            argumentsDelta: JSON.stringify({
              skill_slug: 'user__citation-skill',
            }),
          },
        ],
        finishReason: 'tool_calls',
        usage: { inputTokens: 0, outputTokens: 0 },
      },
    ]);
  });

  it('queries the first available knowledge base for the citation E2E trigger', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const knowledgeBaseId = '123e4567-e89b-12d3-a456-426614174003';
    const citationRequest: ProviderRequest = {
      ...request,
      messages: [
        {
          role: 'user',
          content: [{ type: 'text', text: 'E2E cite first source' }],
        },
      ],
      tools: [
        {
          name: 'knowledge_query',
          description: 'Search a knowledge base',
          parameters: {
            type: 'object',
            properties: {
              knowledgeBaseIds: {
                type: 'array',
                items: { type: 'string', enum: [knowledgeBaseId] },
              },
              queries: { type: 'array', items: { type: 'string' } },
            },
          },
        },
      ],
    };

    const response = await collect(provider.stream(citationRequest));

    expect(response).toEqual([
      {
        toolCallDeltas: [
          {
            index: 0,
            id: 'mock-source-citation-call',
            name: 'knowledge_query',
            argumentsDelta: JSON.stringify({
              knowledgeBaseIds: [knowledgeBaseId],
              queries: ['source citation evidence'],
            }),
          },
        ],
        finishReason: 'tool_calls',
        usage: { inputTokens: 0, outputTokens: 0 },
      },
    ]);
  });

  it('cites the returned chunk for the citation E2E trigger', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const citationResultRequest: ProviderRequest = {
      ...request,
      messages: [
        {
          role: 'user',
          content: [{ type: 'text', text: 'E2E cite first source' }],
        },
        {
          role: 'assistant',
          content: [
            {
              type: 'tool_use',
              id: 'mock-source-citation-call',
              name: 'source_query',
              input: {
                sourceIds: [sourceId],
                queries: ['source citation evidence'],
              },
            },
          ],
        },
        {
          role: 'tool_result',
          content: [
            {
              type: 'tool_result',
              toolCallId: 'mock-source-citation-call',
              toolName: 'source_query',
              result: JSON.stringify([
                {
                  chunkId,
                  sourceId,
                  sourceName: 'Mobility plan.txt',
                  citable: true,
                  content: 'The council approved the mobility plan.',
                },
              ]),
            },
          ],
        },
      ],
      tools: [],
    };

    const response = await collect(provider.stream(citationResultRequest));

    expect(response.map((chunk) => chunk.textDelta).join('')).toBe(
      `The council approved the mobility plan. {{source:${chunkId}|Mobility plan.txt}}`,
    );
  });

  it('cites a chunk returned by knowledge-base retrieval', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const citationResultRequest: ProviderRequest = {
      ...request,
      messages: [
        {
          role: 'user',
          content: [{ type: 'text', text: 'E2E cite first source' }],
        },
        {
          role: 'tool_result',
          content: [
            {
              type: 'tool_result',
              toolCallId: 'mock-source-citation-call',
              toolName: 'knowledge_query',
              result: JSON.stringify([
                {
                  chunkId,
                  documentName: 'Mobility plan.txt',
                  citable: true,
                  content: 'The council approved the mobility plan.',
                },
              ]),
            },
          ],
        },
      ],
      tools: [],
    };

    const response = await collect(provider.stream(citationResultRequest));

    expect(response.map((chunk) => chunk.textDelta).join('')).toBe(
      `The council approved the mobility plan. {{source:${chunkId}|Mobility plan.txt}}`,
    );
  });

  it('echoes a requested chat name in the runtime response', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const namingRequest: ProviderRequest = {
      ...request,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Name this chat {{legal:DE/BGB/sec_433/par_2}}',
            },
          ],
        },
      ],
    };

    const response = await collect(provider.stream(namingRequest));

    expect(response.map((chunk) => chunk.textDelta).join('')).toBe(
      "I'll name this chat {{legal:DE/BGB/sec_433/par_2}}. You're talking to bedrock::claude-sonnet-4-6",
    );
    expect(response.at(-1)?.usage).toEqual({
      inputTokens: 0,
      outputTokens: 0,
    });
  });

  it('requests every document and website in the paginated research scenario', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const researchRequest: ProviderRequest = {
      ...request,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text:
                'E2E trigger paginated research: ' +
                JSON.stringify({
                  documentIds: ['document-1', 'document-2', 'document-3'],
                  urls: [
                    'http://127.0.0.1:3198/one',
                    'http://127.0.0.1:3198/two',
                    'http://127.0.0.1:3198/three',
                  ],
                }),
            },
          ],
        },
      ],
    };

    const response = await collect(provider.stream(researchRequest));
    const calls = response.flatMap((chunk) => chunk.toolCallDeltas ?? []);

    expect(calls.map((call) => call.name)).toEqual([
      'read_document',
      'read_document',
      'read_document',
      'website_content',
      'website_content',
      'website_content',
    ]);
    expect(response.at(-1)).toMatchObject({
      finishReason: 'tool_calls',
      usage: { inputTokens: 0, outputTokens: 0 },
    });
  });

  it('returns an answer when paginated research is retried after thinking only', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const researchRequest: ProviderRequest = {
      ...request,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'E2E trigger paginated research: {"documentIds":[],"urls":[]}',
            },
          ],
        },
        {
          role: 'tool_result',
          content: [
            {
              type: 'tool_result',
              toolCallId: 'document-0',
              toolName: 'read_document',
              result: '{"truncated":true}',
            },
          ],
        },
      ],
    };

    const firstResponse = await collect(provider.stream(researchRequest));
    const recoveredResponse = await collect(provider.stream(researchRequest));

    expect(firstResponse.map((chunk) => chunk.textDelta).join('')).toBe('');
    expect(firstResponse.map((chunk) => chunk.thinkingDelta).join('')).toBe(
      'I have enough research to answer.',
    );
    expect(recoveredResponse.map((chunk) => chunk.textDelta).join('')).toBe(
      'research-complete::bedrock::claude-sonnet-4-6',
    );
    expect(recoveredResponse.at(-1)?.usage).toEqual({
      inputTokens: 0,
      outputTokens: 0,
    });
  });

  it('echoes the extracted inline document for the echo E2E trigger', async () => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const document = '[Document: plan.txt]\nMobility plan\n[End document]';

    const chunks = await collect(
      provider.stream({
        instructions: '',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: document },
              { type: 'text', text: 'E2E echo extracted inline document' },
            ],
          },
        ],
        tools: [],
      }),
    );

    expect(chunks.map((chunk) => chunk.textDelta).join('')).toBe(document);
  });
});

it.each(['xml', 'json', 'txt'])(
  'streams a downloadable %s file and continues after acknowledgement',
  async (format) => {
    const provider = new MockInferenceProviderFactory().resolveProvider(model);
    const fileRequest: ProviderRequest = {
      ...request,
      messages: [
        {
          role: 'user',
          content: [{ type: 'text', text: `E2E create file ${format}` }],
        },
      ],
    };
    const chunks = await collect(provider.stream(fileRequest));
    const args = chunks
      .flatMap((chunk) => chunk.toolCallDeltas ?? [])
      .map((delta) => delta.argumentsDelta)
      .join('');
    expect(chunks[0].toolCallDeltas?.[0].name).toBe('create_file');
    expect(JSON.parse(args)).toEqual({
      filename: `Bürgerbericht.${format}`,
      format,
      content: 'Grüße aus Köln\n',
    });
    const next: ProviderRequest = {
      ...fileRequest,
      messages: [
        ...fileRequest.messages,
        {
          role: 'tool_result',
          content: [
            {
              type: 'tool_result',
              toolCallId: 'mock-create-file',
              toolName: 'create_file',
              result: 'Tool has been displayed successfully',
              isError: false,
            },
          ],
        },
      ],
    };
    const reply = await collect(provider.stream(next));
    expect(reply.map((chunk) => chunk.textDelta).join('')).toContain(
      'file-created::',
    );
  },
);
