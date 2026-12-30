import { Client } from '@modelcontextprotocol/client';
import { McpServer } from '@modelcontextprotocol/server';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  MAX_POST_BODY_BYTES,
  pollRequestSchema,
  pollResponseSchema,
  postMessagesRequestSchema,
  type PollRequest,
  type PollResponse,
  type PostMessagesRequest,
} from './endpoints';
import { SessionEndedError } from './errors';
import { LongPollClientTransport } from './mcp-client';
import { LongPollServerTransport } from './mcp-server';

const FAST_BACKOFF = {
  initialDelayMs: 1,
  maxDelayMs: 5,
  multiplier: 2,
  jitter: 0,
};

/** Every request and answer crosses a JSON boundary and the contract schemas, like over HTTP. */
function overTheWire<T>(schema: z.ZodType<T>, value: unknown): T {
  return schema.parse(JSON.parse(JSON.stringify(value)));
}

interface LinkFaults {
  /** Loses the answer of the first poll that carries this method. */
  dropPollAnswerWith?: string;
  /** Delivers every post twice, as when the runner retries after a lost answer. */
  duplicatePosts?: boolean;
  /** Fails the first post before Core receives it. */
  failFirstPost?: boolean;
}

/** Core's default JSON body limit (`HTTP_BODY_LIMIT`); larger posts get a 413. */
const CORE_BODY_LIMIT_BYTES = 5 * 1024 * 1024;

function createLink(faults: LinkFaults = {}) {
  const core = new LongPollClientTransport({ maxHoldMs: 50 });
  let dropped = false;
  let postFailures = 0;
  const postSizes: number[] = [];
  const postedSeqs: number[] = [];
  const runner = new LongPollServerTransport({
    backoff: FAST_BACKOFF,
    poll: async (request: PollRequest, signal: AbortSignal) => {
      const response = await core.poll(
        overTheWire(pollRequestSchema, request),
        { signal },
      );
      const carriesMethod = response.messages.some(
        (entry) => entry.message.method === faults.dropPollAnswerWith,
      );
      if (carriesMethod && !dropped) {
        dropped = true;
        throw new Error('connection reset');
      }
      return overTheWire<PollResponse>(pollResponseSchema, response);
    },
    post: (request: PostMessagesRequest) => {
      if (faults.failFirstPost && postFailures++ === 0) {
        return Promise.reject(new Error('connection reset'));
      }
      const size = Buffer.byteLength(JSON.stringify(request));
      postSizes.push(size);
      if (size > CORE_BODY_LIMIT_BYTES) {
        return Promise.reject(new Error('Ayunis answered with HTTP 413'));
      }
      const body = overTheWire(postMessagesRequestSchema, request);
      postedSeqs.push(...body.messages.map((entry) => entry.seq));
      core.receive(body);
      if (faults.duplicatePosts) core.receive(body);
      return Promise.resolve();
    },
  });
  return { core, runner, postSizes, postedSeqs };
}

function createServer(): McpServer {
  const server = new McpServer({ name: 'runner', version: '0.0.0' });
  server.registerTool(
    'echo',
    {
      description: 'Echoes the text',
      inputSchema: z.object({ text: z.string() }),
    },
    ({ text }) => ({ content: [{ type: 'text', text }] }),
  );
  server.registerTool(
    'large',
    { inputSchema: z.object({ characters: z.number() }) },
    ({ characters }) => ({
      content: [{ type: 'text', text: 'x'.repeat(characters) }],
    }),
  );
  server.registerTool(
    'count',
    { inputSchema: z.object({ to: z.number() }) },
    async ({ to }, ctx) => {
      const progressToken = ctx.mcpReq._meta?.progressToken;
      for (let progress = 1; progress <= to; progress++) {
        if (progressToken !== undefined) {
          await ctx.mcpReq.notify({
            method: 'notifications/progress',
            params: { progressToken, progress, total: to },
          });
        }
      }
      return { content: [{ type: 'text', text: `counted to ${to}` }] };
    },
  );
  return server;
}

const cleanups: (() => Promise<void>)[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup();
});

async function connect(faults?: LinkFaults, server = createServer()) {
  const { core, runner, postSizes, postedSeqs } = createLink(faults);
  const client = new Client({ name: 'core', version: '0.0.0' });
  await server.connect(runner);
  await client.connect(core);
  cleanups.push(async () => {
    await client.close();
    await server.close();
  });
  return { client, core, runner, server, postSizes, postedSeqs };
}

describe('MCP over the long-poll link', () => {
  it('lists the runner tools for Core', async () => {
    const { client } = await connect();

    const { tools } = await client.listTools();

    expect(tools.map((tool) => tool.name)).toEqual(['echo', 'large', 'count']);
    expect(tools[0].description).toBe('Echoes the text');
  });

  it('runs a tool call on the runner and returns its result', async () => {
    const { client } = await connect();

    const result = await client.callTool({
      name: 'echo',
      arguments: { text: 'Ratsprotokolle 2024' },
    });

    expect(result.content).toEqual([
      { type: 'text', text: 'Ratsprotokolle 2024' },
    ]);
  });

  it('delivers progress notifications before the result', async () => {
    const { client } = await connect();
    const progress: number[] = [];

    const result = await client.callTool(
      { name: 'count', arguments: { to: 3 } },
      { onprogress: (update) => progress.push(update.progress) },
    );

    expect(progress).toEqual([1, 2, 3]);
    expect(result.content).toEqual([{ type: 'text', text: 'counted to 3' }]);
  });

  it('forwards cancellation so the runner aborts the running tool', async () => {
    const server = createServer();
    let started!: () => void;
    const toolStarted = new Promise<void>((resolve) => (started = resolve));
    const toolAborted = new Promise<void>((resolve) => {
      server.registerTool('wait', {}, (ctx) => {
        started();
        return new Promise((_, reject) => {
          ctx.mcpReq.signal.addEventListener('abort', () => {
            resolve();
            reject(new Error('aborted'));
          });
        });
      });
    });
    const { client } = await connect({}, server);
    const controller = new AbortController();

    const call = client.callTool(
      { name: 'wait', arguments: {} },
      { signal: controller.signal },
    );
    await toolStarted;
    controller.abort('user stopped the run');

    await expect(call).rejects.toThrow();
    await expect(toolAborted).resolves.toBeUndefined();
  });

  it('redelivers messages whose poll answer was lost', async () => {
    const { client } = await connect({ dropPollAnswerWith: 'tools/call' });

    const result = await client.callTool({
      name: 'echo',
      arguments: { text: 'after a dropped connection' },
    });

    expect(result.content).toEqual([
      { type: 'text', text: 'after a dropped connection' },
    ]);
  });

  it('ignores posts that arrive twice and retries failed posts', async () => {
    const { client } = await connect({
      duplicatePosts: true,
      failFirstPost: true,
    });
    const progress: number[] = [];

    await client.callTool(
      { name: 'count', arguments: { to: 2 } },
      { onprogress: (update) => progress.push(update.progress) },
    );

    expect(progress).toEqual([1, 2]);
  });

  it('splits large results into posts under the body limit, each delivered once', async () => {
    const { client, postSizes, postedSeqs } = await connect();
    const characters = 1_000_000;

    const results = await Promise.all(
      Array.from({ length: 12 }, () =>
        client.callTool({ name: 'large', arguments: { characters } }),
      ),
    );

    for (const result of results) {
      expect(result.content).toEqual([
        { type: 'text', text: 'x'.repeat(characters) },
      ]);
    }
    expect(postSizes.length).toBeGreaterThan(1);
    expect(Math.max(...postSizes)).toBeLessThanOrEqual(MAX_POST_BODY_BYTES);
    expect(new Set(postedSeqs).size).toBe(postedSeqs.length);
  });

  it('answers a call whose result exceeds the body limit with an error and keeps going', async () => {
    const { client } = await connect();

    const tooLarge = client.callTool({
      name: 'large',
      arguments: { characters: CORE_BODY_LIMIT_BYTES },
    });

    await expect(tooLarge).rejects.toThrow(/too large/);
    const next = await client.callTool({
      name: 'echo',
      arguments: { text: 'still connected' },
    });
    expect(next.content).toEqual([{ type: 'text', text: 'still connected' }]);
  });

  it('closes the runner transport when Core ends the session', async () => {
    const { client, core, runner } = await connect();
    const runnerClosed = new Promise<void>((resolve) => {
      const previous = runner.onclose;
      runner.onclose = () => {
        previous?.();
        resolve();
      };
    });

    await core.close();

    await expect(runnerClosed).resolves.toBeUndefined();
    await expect(client.listTools()).rejects.toThrow();
    expect(() => core.receive({ messages: [] })).toThrow(SessionEndedError);
  });
});
