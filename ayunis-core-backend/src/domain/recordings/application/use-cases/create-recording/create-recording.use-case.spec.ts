import { randomUUID } from 'crypto';
import type { ContextService } from 'src/common/context/services/context.service';
import type { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository.port';
import type { RecordingAccessService } from 'src/domain/recordings/application/services/recording-access.service';
import type { Recording } from 'src/domain/recordings/domain/recording';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';
import { CreateRecordingCommand } from './create-recording.command';
import { CreateRecordingUseCase } from './create-recording.use-case';

describe(CreateRecordingUseCase.name, () => {
  const orgId = randomUUID();
  const userId = randomUUID();

  function setup() {
    const repository = {
      save: jest.fn((recording: Recording) => Promise.resolve(recording)),
    };
    const access = { requireCreate: jest.fn().mockResolvedValue(undefined) };
    const context = {
      get: (key: string) =>
        ({
          userId,
          orgId,
          role: UserRole.USER,
          systemRole: SystemRole.CUSTOMER,
        })[key],
    };
    const useCase = new CreateRecordingUseCase(
      repository as unknown as RecordingRepository,
      access as unknown as RecordingAccessService,
      context as unknown as ContextService,
    );
    return { useCase, repository };
  }

  afterEach(() => jest.useRealTimers());

  it('names a recording created without a name after its Berlin creation date and marks the name pending', async () => {
    jest.useFakeTimers({ now: new Date('2026-07-14T22:30:00Z') });
    const { useCase, repository } = setup();

    await useCase.execute(new CreateRecordingCommand({ type: 'personal' }));

    expect(repository.save.mock.calls[0][0]).toMatchObject({
      name: 'Besprechung vom 15.07.2026',
      namePending: true,
    });
  });

  it('keeps a given name and never marks it pending, so it is not replaced later', async () => {
    const { useCase, repository } = setup();

    await useCase.execute(
      new CreateRecordingCommand({ type: 'personal' }, 'Bauausschuss'),
    );

    expect(repository.save.mock.calls[0][0]).toMatchObject({
      name: 'Bauausschuss',
      namePending: false,
    });
  });
});
