import { randomUUID } from 'node:crypto';
import { Controller, Get, Module } from '@nestjs/common';
import { APP_FILTER, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { setError } from '@appsignal/nodejs';
import { QueryFailedError } from 'typeorm';
import type { ContextService } from 'src/common/context/services/context.service';
import { ApplicationErrorFilter } from 'src/common/filters/application-error.filter';
import type { ThreadCompactionsRepository } from 'src/domain/threads/application/ports/thread-compactions.repository.port';
import type { ThreadsRepository } from 'src/domain/threads/application/ports/threads.repository.port';
import { FindThreadQuery } from './find-thread.query';
import { FindThreadUseCase } from './find-thread.use-case';

jest.mock('@appsignal/nodejs', () => ({ setError: jest.fn() }));

const threadsRepository = { findOne: jest.fn() };
const threadCompactionsRepository = { findLatestByThreadId: jest.fn() };
const contextService = { get: jest.fn() };

@Controller()
class ThreadReadController {
  private readonly findThreadUseCase = new FindThreadUseCase(
    threadsRepository as unknown as ThreadsRepository,
    threadCompactionsRepository as unknown as ThreadCompactionsRepository,
    contextService as unknown as ContextService,
  );

  @Get('thread')
  async findOne(): Promise<{ id: string }> {
    const { thread } = await this.findThreadUseCase.execute(
      new FindThreadQuery(randomUUID()),
    );
    return { id: thread.id };
  }
}

@Module({
  controllers: [ThreadReadController],
  providers: [{ provide: APP_FILTER, useClass: ApplicationErrorFilter }],
})
class ThreadReadModule {}

function driverError(message: string, code: string): Error {
  return Object.assign(new Error(message), { code });
}

function queryFailed(message: string, code: string): QueryFailedError {
  return new QueryFailedError(
    'SELECT 1',
    undefined,
    driverError(message, code),
  );
}

describe('FindThreadUseCase behind the HTTP error filter', () => {
  let app: NestExpressApplication;
  let baseUrl: string;

  beforeAll(async () => {
    app = await NestFactory.create<NestExpressApplication>(ThreadReadModule, {
      logger: false,
    });
    await app.listen(0, '127.0.0.1');
    const { port } = app.getHttpServer().address() as { port: number };
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    jest.mocked(setError).mockClear();
    contextService.get.mockReset().mockReturnValue(randomUUID());
    threadsRepository.findOne.mockReset();
    threadCompactionsRepository.findLatestByThreadId
      .mockReset()
      .mockResolvedValue(null);
  });

  async function readThread(): Promise<{ status: number; body: unknown }> {
    const response = await fetch(`${baseUrl}/thread`);
    return { status: response.status, body: await response.json() };
  }

  it.each([
    [
      'Postgres terminating the connection on shutdown (57P01)',
      () =>
        queryFailed(
          'terminating connection due to administrator command',
          '57P01',
        ),
    ],
    [
      'Postgres refusing connections while shutting down (57P03)',
      () => driverError('the database system is shutting down', '57P03'),
    ],
    [
      'a pool connect timeout behind a full pool',
      () => new Error('timeout exceeded when trying to connect'),
    ],
    [
      'a pool connect timeout on a new connection',
      () => new Error('Connection terminated due to connection timeout'),
    ],
  ])('answers 503 SERVICE_UNAVAILABLE for %s', async (_name, build) => {
    threadsRepository.findOne.mockRejectedValue(build());

    const { status, body } = await readThread();

    expect(status).toBe(503);
    expect(body).toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
    expect(setError).toHaveBeenCalledTimes(1);
    expect(setError).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'SERVICE_UNAVAILABLE' }),
    );
  });

  it('answers 503 when the compaction lookup loses the database', async () => {
    threadsRepository.findOne.mockResolvedValue({ id: randomUUID() });
    threadCompactionsRepository.findLatestByThreadId.mockRejectedValue(
      queryFailed(
        'terminating connection due to administrator command',
        '57P01',
      ),
    );

    const { status, body } = await readThread();

    expect(status).toBe(503);
    expect(body).toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
  });

  it.each([
    [
      'a query referencing a missing column',
      () => queryFailed('column "x" does not exist', '42703'),
    ],
    [
      'a statement timeout',
      () =>
        queryFailed('canceling statement due to statement timeout', '57014'),
    ],
    ['a programming error', () => new TypeError('x is not a function')],
    [
      'a generic message that merely mentions the database',
      () => new Error('database unavailable'),
    ],
  ])(
    'keeps %s as a reported 500 UNEXPECTED_THREAD_ERROR',
    async (_name, build) => {
      threadsRepository.findOne.mockRejectedValue(build());

      const { status, body } = await readThread();

      expect(status).toBe(500);
      expect(body).toMatchObject({
        code: 'UNEXPECTED_THREAD_ERROR',
        message: 'Internal server error',
      });
      expect(body).not.toHaveProperty('metadata');
      expect(setError).toHaveBeenCalledTimes(1);
      expect(setError).toHaveBeenCalledWith(
        expect.objectContaining({ code: 'UNEXPECTED_THREAD_ERROR' }),
      );
    },
  );

  it('keeps a missing thread as an unreported 404', async () => {
    threadsRepository.findOne.mockResolvedValue(null);

    const { status, body } = await readThread();

    expect(status).toBe(404);
    expect(body).toMatchObject({ code: 'THREAD_NOT_FOUND' });
    expect(setError).not.toHaveBeenCalled();
  });
});
