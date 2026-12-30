// A minimal MCP server over stdio for the runner's plugin tests. Plain
// JSON-RPC without dependencies, so it runs from any directory and in the
// runner image.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const tools = [
  {
    name: 'echo',
    title: 'Echo',
    description: 'Returns the given text.',
    inputSchema: {
      type: 'object',
      properties: { text: { type: 'string' } },
      required: ['text'],
    },
  },
  {
    name: 'environment',
    description: 'Describes the process the server runs in.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'slow',
    description: 'Reports progress until it is cancelled.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'probe',
    description: 'Tells whether the server can read a file.',
    inputSchema: {
      type: 'object',
      properties: { path: { type: 'string' } },
      required: ['path'],
    },
  },
  {
    name: 'remember',
    description: 'Stores a secret in PLUGIN_DATA.',
    inputSchema: {
      type: 'object',
      properties: { secret: { type: 'string' } },
      required: ['secret'],
    },
  },
];

const slowCalls = new Map();

function send(message) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
}

function text(value) {
  return { content: [{ type: 'text', text: value }] };
}

function describeProcess() {
  return {
    PLUGIN_ROOT: process.env.PLUGIN_ROOT,
    PLUGIN_DATA: process.env.PLUGIN_DATA,
    HOME: process.env.HOME,
    CONFIG: process.env.CONFIG,
    cwd: process.cwd(),
    uid: process.getuid(),
    gid: process.getgid(),
    args: process.argv.slice(1),
    runnerVariables: Object.keys(process.env).filter((name) =>
      /^(AYUNIS_|ENVIRONMENT_RUNNER_|NODE_)|PROXY/i.test(name),
    ),
  };
}

function call(id, params) {
  const args = params.arguments ?? {};
  switch (params.name) {
    case 'echo':
      return send({ id, result: text(`echo: ${args.text}`) });
    case 'environment':
      return send({ id, result: text(JSON.stringify(describeProcess())) });
    case 'probe':
      try {
        fs.readFileSync(args.path);
        return send({ id, result: text('readable') });
      } catch (error) {
        return send({ id, result: text(error.code ?? String(error)) });
      }
    case 'remember': {
      const file = path.join(process.env.PLUGIN_DATA, 'secret.txt');
      fs.writeFileSync(file, args.secret);
      return send({ id, result: text(file) });
    }
    case 'slow': {
      const token = params._meta?.progressToken;
      let progress = 0;
      const timer = setInterval(() => {
        progress += 1;
        if (token !== undefined) {
          send({
            method: 'notifications/progress',
            params: { progressToken: token, progress, message: `step ${progress}` },
          });
        }
      }, 50);
      slowCalls.set(id, timer);
      return undefined;
    }
    default:
      return send({ id, error: { code: -32602, message: `Unknown tool ${params.name}` } });
  }
}

function cancel(requestId) {
  clearInterval(slowCalls.get(requestId));
  slowCalls.delete(requestId);
  fs.writeFileSync(path.join(process.env.PLUGIN_DATA, 'cancelled'), String(requestId));
}

readline.createInterface({ input: process.stdin }).on('line', (line) => {
  const message = JSON.parse(line);
  if (message.method === 'initialize') {
    send({
      id: message.id,
      result: {
        protocolVersion: message.params.protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: 'fixture', version: '1.0.0' },
      },
    });
  } else if (message.method === 'tools/list') {
    send({ id: message.id, result: { tools } });
  } else if (message.method === 'tools/call') {
    call(message.id, message.params);
  } else if (message.method === 'notifications/cancelled') {
    cancel(message.params.requestId);
  } else if (message.id !== undefined && message.method !== undefined) {
    send({ id: message.id, result: {} });
  }
});

process.stderr.write('fixture server started\n');
