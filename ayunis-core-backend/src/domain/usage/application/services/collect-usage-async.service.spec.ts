import type { EventEmitter2 } from '@nestjs/event-emitter';
import { RunUsageCollectionEvent } from 'src/domain/usage/application/events/run-usage-collection.event';
import { buildTokenUsage } from 'src/domain/usage/testing/usage.fixtures';
import { CollectUsageCommand } from 'src/domain/usage/application/use-cases/collect-usage/collect-usage.command';
import type { CollectUsageUseCase } from 'src/domain/usage/application/use-cases/collect-usage/collect-usage.use-case';
import type { Usage } from 'src/domain/usage/domain/usage.entity';
import { CollectUsageAsyncService } from './collect-usage-async.service';

const usage = buildTokenUsage();
const command = new CollectUsageCommand({
  organizationId: usage.organizationId,
  attribution: usage.attribution,
  category: usage.category,
  consumption: usage.consumption,
});

describe('CollectUsageAsyncService', () => {
  let collectUsageUseCase: jest.Mocked<CollectUsageUseCase>;
  let eventEmitter: jest.Mocked<EventEmitter2>;
  let service: CollectUsageAsyncService;

  beforeEach(() => {
    collectUsageUseCase = {
      execute: jest.fn().mockResolvedValue(usage),
    } as unknown as jest.Mocked<CollectUsageUseCase>;
    eventEmitter = {
      emitAsync: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<EventEmitter2>;
    service = new CollectUsageAsyncService(collectUsageUseCase, eventEmitter);
  });

  it('awaits critical persistence before resolving', async () => {
    let resolvePersistence: ((value: Usage) => void) | undefined;
    collectUsageUseCase.execute.mockReturnValue(
      new Promise((resolve) => {
        resolvePersistence = resolve;
      }),
    );
    let settled = false;

    const collection = service
      .collectCritical(command, 'agent_runtime')
      .then(() => {
        settled = true;
      });
    await Promise.resolve();

    expect(settled).toBe(false);

    resolvePersistence?.(usage);
    await collection;
    expect(settled).toBe(true);
  });

  it('emits only the run-usage outcome; the persisted entry is announced by the use case', async () => {
    await service.collectCritical(command, 'agent_runtime');

    expect(eventEmitter.emitAsync.mock.calls).toEqual([
      [
        RunUsageCollectionEvent.EVENT_NAME,
        new RunUsageCollectionEvent('agent_runtime', 'success'),
      ],
    ]);
  });

  it('propagates critical persistence failures after emitting failure telemetry', async () => {
    const persistenceError = new Error('Usage database unavailable');
    collectUsageUseCase.execute.mockRejectedValue(persistenceError);

    await expect(
      service.collectCritical(command, 'agent_runtime'),
    ).rejects.toBe(persistenceError);

    expect(eventEmitter.emitAsync.mock.calls).toEqual([
      [
        RunUsageCollectionEvent.EVENT_NAME,
        new RunUsageCollectionEvent('agent_runtime', 'error'),
      ],
    ]);
  });

  it('keeps event-emission failures best-effort for critical collection', async () => {
    eventEmitter.emitAsync.mockRejectedValue(
      new Error('Telemetry listener unavailable'),
    );

    await expect(
      service.collectCritical(command, 'agent_runtime'),
    ).resolves.toBeUndefined();
  });
});
