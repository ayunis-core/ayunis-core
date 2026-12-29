import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import net from 'node:net';
import path from 'node:path';

import { onCleanup, tempDir } from './harness';

/** A self-signed certificate for `hostNames`, trusted via NODE_EXTRA_CA_CERTS. */
export async function selfSignedCertificate(hostNames: readonly string[]) {
  const dir = await tempDir();
  const key = path.join(dir, 'key.pem');
  const cert = path.join(dir, 'cert.pem');
  execFileSync(
    // The test generates its certificate with the system's openssl.
    // eslint-disable-next-line sonarjs/no-os-command-from-path
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'ec',
      '-pkeyopt',
      'ec_paramgen_curve:prime256v1',
      '-nodes',
      '-keyout',
      key,
      '-out',
      cert,
      '-days',
      '1',
      '-subj',
      `/CN=${hostNames[0]}`,
      '-addext',
      'subjectAltName=' + hostNames.map((name) => 'DNS:' + name).join(','),
    ],
    { stdio: 'ignore' },
  );
  return {
    certPath: cert,
    tls: {
      key: await fs.readFile(key, 'utf8'),
      cert: await fs.readFile(cert, 'utf8'),
    },
  };
}

/**
 * A forwarding proxy that tunnels CONNECT requests and records them. Targets
 * named in `aliases` are reached on 127.0.0.1, so a container can name the
 * Docker host.
 */
export async function startConnectProxy(
  options: { host?: string; aliases?: readonly string[] } = {},
) {
  const tunnels: string[] = [];
  const server = http.createServer((_, response) =>
    response.writeHead(405).end(),
  );
  const sockets = new Set<net.Socket>();
  server.on('connect', (request, client: net.Socket) => {
    tunnels.push(request.url ?? '');
    sockets.add(client);
    const [host, port] = (request.url ?? '').split(':');
    const target = options.aliases?.includes(host) ? '127.0.0.1' : host;
    const upstream = net.connect(Number(port), target, () => {
      client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      upstream.pipe(client).pipe(upstream);
    });
    sockets.add(upstream);
    upstream.on('error', () => client.destroy());
    client.on('error', () => upstream.destroy());
  });
  await new Promise<void>((resolve) =>
    server.listen(0, options.host ?? '127.0.0.1', resolve),
  );
  onCleanup(async () => {
    server.closeAllConnections();
    for (const socket of sockets) socket.destroy();
    await new Promise((resolve) => server.close(resolve));
  });
  const { port } = server.address() as AddressInfo;
  return { port, url: `http://127.0.0.1:${port}`, tunnels };
}
