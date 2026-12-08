import { createServer, type Server, type Socket } from 'node:net';
import { Controller, Get, Module } from '@nestjs/common';
import { APP_FILTER, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Pool } from 'pg';
import { UnexpectedTeamError } from 'src/iam/teams/application/teams.errors';
import { ApplicationErrorFilter } from './application-error.filter';

jest.mock('@appsignal/nodejs', () => ({ setError: jest.fn() }));

// The filter recognises a pool timeout by pg-pool's exact message text, which
// hand-made error objects cannot guard against a reworded `pg` release. These
// errors come from a real pool whose server accepts the socket and never
// answers the startup message.
let pool: Pool;

@Controller()
class OutageController {
  // pg-pool: 'Connection terminated due to connection timeout'
  @Get('connect-timeout')
  async connectTimeout(): Promise<void> {
    await pool.query('select 1');
  }

  // pg-pool: 'timeout exceeded when trying to connect', raised for a caller
  // queued behind the only slot of a full pool.
  @Get('queue-timeout')
  async queueTimeout(): Promise<void> {
    pool.connect().catch(() => undefined);
    await pool.connect();
  }

  @Get('wrapped')
  async wrapped(): Promise<void> {
    try {
      await pool.query('select 1');
    } catch (error) {
      throw new UnexpectedTeamError(error);
    }
  }

  @Get('bug')
  bug(): void {
    throw new UnexpectedTeamError(new Error('column "x" does not exist'));
  }
}

@Module({
  controllers: [OutageController],
  providers: [{ provide: APP_FILTER, useClass: ApplicationErrorFilter }],
})
class OutageModule {}

describe('ApplicationErrorFilter over HTTP with a real pg pool', () => {
  let silentServer: Server;
  const sockets = new Set<Socket>();
  let app: NestExpressApplication;
  let baseUrl: string;

  beforeAll(async () => {
    silentServer = createServer((socket) => {
      sockets.add(socket);
      socket.on('error', () => undefined);
      socket.on('close', () => sockets.delete(socket));
    });
    await new Promise<void>((resolve) =>
      silentServer.listen(0, '127.0.0.1', resolve),
    );
    const { port: databasePort } = silentServer.address() as { port: number };
    pool = new Pool({
      host: '127.0.0.1',
      port: databasePort,
      max: 1,
      connectionTimeoutMillis: 100,
    });

    app = await NestFactory.create<NestExpressApplication>(OutageModule, {
      logger: false,
    });
    await app.listen(0, '127.0.0.1');
    const { port } = app.getHttpServer().address() as { port: number };
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    await app?.close();
    await pool?.end();
    sockets.forEach((socket) => socket.destroy());
    await new Promise((resolve) => silentServer.close(resolve));
  });

  it.each(['connect-timeout', 'queue-timeout', 'wrapped'])(
    'answers 503 SERVICE_UNAVAILABLE on /%s',
    async (route) => {
      const response = await fetch(`${baseUrl}/${route}`);

      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({
        code: 'SERVICE_UNAVAILABLE',
      });
    },
  );

  it('keeps a module error wrapping an ordinary bug as its own 500', async () => {
    const response = await fetch(`${baseUrl}/bug`);

    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({
      code: 'UNEXPECTED_TEAM_ERROR',
    });
  });
});
