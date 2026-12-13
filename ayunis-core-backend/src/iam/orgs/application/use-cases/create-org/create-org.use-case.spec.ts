import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';

jest.mock('@nestjs-cls/transactional', () => ({
  Transactional:
    () =>
    (
      _target: object,
      _propertyName: string | symbol,
      descriptor: PropertyDescriptor,
    ) =>
      descriptor,
}));

import { CreateOrgUseCase } from './create-org.use-case';
import { CreateOrgCommand } from './create-org.command';
import { OrgsRepository } from 'src/iam/orgs/application/ports/orgs.repository.port';
import { Org } from 'src/iam/orgs/domain/org.entity';
import {
  OrgCreationFailedError,
  UnexpectedOrgError,
} from 'src/iam/orgs/application/orgs.errors';
import { OrgCreatedEvent } from 'src/iam/orgs/application/events/org-created.event';
import { SeedDefaultRolePermissionsUseCase } from 'src/iam/permissions/application/use-cases/seed-default-role-permissions/seed-default-role-permissions.use-case';
import { AssignDefaultCreditRateUseCase } from 'src/iam/credit-rates/application/use-cases/assign-default-credit-rate/assign-default-credit-rate.use-case';
import type { UUID } from 'crypto';

describe('CreateOrgUseCase', () => {
  let useCase: CreateOrgUseCase;
  let mockOrgsRepository: Partial<OrgsRepository>;
  let eventEmitter: jest.Mocked<Pick<EventEmitter2, 'emitAsync'>>;
  let seedDefaultRolePermissionsUseCase: jest.Mocked<
    Pick<SeedDefaultRolePermissionsUseCase, 'execute'>
  >;
  let assignDefaultCreditRateUseCase: jest.Mocked<
    Pick<AssignDefaultCreditRateUseCase, 'execute'>
  >;

  beforeAll(async () => {
    mockOrgsRepository = {
      create: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateOrgUseCase,
        { provide: OrgsRepository, useValue: mockOrgsRepository },
        {
          provide: EventEmitter2,
          useValue: { emitAsync: jest.fn().mockResolvedValue([]) },
        },
        {
          provide: SeedDefaultRolePermissionsUseCase,
          useValue: { execute: jest.fn() },
        },
        {
          provide: AssignDefaultCreditRateUseCase,
          useValue: { execute: jest.fn() },
        },
      ],
    }).compile();

    useCase = module.get<CreateOrgUseCase>(CreateOrgUseCase);
    eventEmitter = module.get(EventEmitter2);
    seedDefaultRolePermissionsUseCase = module.get(
      SeedDefaultRolePermissionsUseCase,
    );
    assignDefaultCreditRateUseCase = module.get(AssignDefaultCreditRateUseCase);
  });
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  it('should create organization successfully', async () => {
    const command = new CreateOrgCommand('Test Organization');
    const mockOrg = new Org({
      id: 'org-id' as UUID,
      name: 'Test Organization',
    });

    jest.spyOn(mockOrgsRepository, 'create').mockResolvedValue(mockOrg);

    const result = await useCase.execute(command);

    expect(result).toBe(mockOrg);
    expect(mockOrgsRepository.create).toHaveBeenCalledWith(expect.any(Org));
    expect(mockOrgsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Test Organization' }),
    );
  });

  it('should emit OrgCreatedEvent after creation', async () => {
    const command = new CreateOrgCommand('Test Organization');
    const mockOrg = new Org({
      id: 'org-id' as UUID,
      name: 'Test Organization',
    });

    jest.spyOn(mockOrgsRepository, 'create').mockResolvedValue(mockOrg);

    await useCase.execute(command);

    expect(eventEmitter.emitAsync).toHaveBeenCalledWith(
      OrgCreatedEvent.EVENT_NAME,
      expect.objectContaining({ orgId: 'org-id', org: mockOrg }),
    );
    // OrgCreatedEvent must not carry a user — that's what user.created is for.
    const orgCreatedCall = (
      eventEmitter.emitAsync as jest.Mock
    ).mock.calls.find(
      ([eventName]: [string]) => eventName === OrgCreatedEvent.EVENT_NAME,
    );
    expect(orgCreatedCall?.[1]).not.toHaveProperty('user');
  });

  it('should seed default role permissions for the created org', async () => {
    const command = new CreateOrgCommand('Test Organization');
    const mockOrg = new Org({
      id: 'org-id' as UUID,
      name: 'Test Organization',
    });

    jest.spyOn(mockOrgsRepository, 'create').mockResolvedValue(mockOrg);

    await useCase.execute(command);

    expect(seedDefaultRolePermissionsUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ orgId: 'org-id' }),
    );
  });

  it('should fail org creation when seeding default permissions fails', async () => {
    const command = new CreateOrgCommand('Test Organization');
    const mockOrg = new Org({
      id: 'org-id' as UUID,
      name: 'Test Organization',
    });

    jest.spyOn(mockOrgsRepository, 'create').mockResolvedValue(mockOrg);
    seedDefaultRolePermissionsUseCase.execute.mockRejectedValueOnce(
      new Error('permission store unavailable'),
    );

    await expect(useCase.execute(command)).rejects.toThrow(UnexpectedOrgError);
    expect(eventEmitter.emitAsync).not.toHaveBeenCalled();
  });

  it('gives the created org the default credit rate and fails org creation when that fails', async () => {
    const mockOrg = new Org({
      id: 'org-id' as UUID,
      name: 'Test Organization',
    });
    jest.spyOn(mockOrgsRepository, 'create').mockResolvedValue(mockOrg);

    await useCase.execute(new CreateOrgCommand('Test Organization'));
    expect(assignDefaultCreditRateUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ orgId: 'org-id' }),
    );

    jest.clearAllMocks();
    assignDefaultCreditRateUseCase.execute.mockRejectedValueOnce(
      new Error('credit rate store unavailable'),
    );
    await expect(
      useCase.execute(new CreateOrgCommand('Test Organization')),
    ).rejects.toThrow(UnexpectedOrgError);
    expect(eventEmitter.emitAsync).not.toHaveBeenCalled();
  });

  it('should throw OrgCreationFailedError for empty name', async () => {
    const command = new CreateOrgCommand('');

    await expect(useCase.execute(command)).rejects.toThrow(
      OrgCreationFailedError,
    );
    expect(eventEmitter.emitAsync).not.toHaveBeenCalled();
  });

  it('should throw OrgCreationFailedError for whitespace-only name', async () => {
    const command = new CreateOrgCommand('   ');

    await expect(useCase.execute(command)).rejects.toThrow(
      OrgCreationFailedError,
    );
  });

  it('should wrap unexpected errors in UnexpectedOrgError', async () => {
    const command = new CreateOrgCommand('Test Organization');

    jest
      .spyOn(mockOrgsRepository, 'create')
      .mockRejectedValue(new Error('Database error'));

    await expect(useCase.execute(command)).rejects.toThrow(UnexpectedOrgError);
    expect(eventEmitter.emitAsync).not.toHaveBeenCalled();
  });
});
