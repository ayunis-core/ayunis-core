import http from 'node:http';
import https from 'node:https';
import type { AddressInfo } from 'node:net';

import { onCleanup } from './harness';

interface JsonRpcRequest {
  readonly id?: number | string;
  readonly method: string;
  readonly params?: Record<string, unknown>;
}

export interface HttpMcpServer {
  readonly port: number;
  /** Header sets of every request the server received. */
  readonly requests: http.IncomingHttpHeaders[];
}

const LOOKUP_TOOL = {
  name: 'lookup',
  description: 'Looks up a council decision.',
  inputSchema: {
    type: 'object',
    properties: { query: { type: 'string' } },
  },
};

/**
 * A Streamable HTTP MCP server that answers with JSON, standing in for a
 * system in the host's network. `redirectTo` makes it answer every request
 * with a redirect instead.
 */
export async function startHttpMcpServer(
  options: {
    host?: string;
    tls?: { key: string; cert: string };
    redirectTo?: string;
  } = {},
): Promise<HttpMcpServer> {
  const requests: http.IncomingHttpHeaders[] = [];
  const handler: http.RequestListener = (request, response) => {
    requests.push(request.headers);
    if (options.redirectTo !== undefined) {
      response.writeHead(307, { location: options.redirectTo }).end();
      return;
    }
    if (request.method !== 'POST') {
      response.writeHead(405).end();
      return;
    }
    let body = '';
    request.on('data', (chunk: Buffer) => (body += chunk.toString()));
    request.on('end', () =>
      answer(JSON.parse(body) as JsonRpcRequest, response),
    );
  };
  const server = options.tls
    ? https.createServer(options.tls, handler)
    : http.createServer(handler);
  await new Promise<void>((resolve) =>
    server.listen(0, options.host ?? '127.0.0.1', resolve),
  );
  onCleanup(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  return { port: (server.address() as AddressInfo).port, requests };
}

function answer(message: JsonRpcRequest, response: http.ServerResponse): void {
  if (message.id === undefined) {
    response.writeHead(202).end();
    return;
  }
  const result = resultFor(message);
  response
    .writeHead(200, { 'content-type': 'application/json' })
    .end(JSON.stringify({ jsonrpc: '2.0', id: message.id, result }));
}

function resultFor(message: JsonRpcRequest): unknown {
  switch (message.method) {
    case 'initialize':
      return {
        protocolVersion: message.params?.protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: 'ratsinfo', version: '1.0.0' },
      };
    case 'tools/list':
      return { tools: [LOOKUP_TOOL] };
    case 'tools/call': {
      const args = message.params?.arguments as { query?: string } | undefined;
      return {
        content: [{ type: 'text', text: `Decision about ${args?.query}` }],
      };
    }
    default:
      return {};
  }
}
