import { DefaultModelSelectionsRepository } from 'src/domain/models/application/ports/default-model-selections.repository.port';
import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { SetTeamDefaultModelUseCase } from './set-team-default-model.use-case';
import { SetTeamDefaultModelCommand } from './set-team-default-model.command';
import { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository.port';
import { GetTeamUseCase } from 'src/iam/teams/application/use-cases/get-team/get-team.use-case';
import { Team } from 'src/iam/teams/domain/team.entity';
import { TeamNotFoundError } from 'src/iam/teams/application/teams.errors';
import { ContextService } from 'src/common/context/services/context.service';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import {
  PermittedModelNotFoundError,
  PermittedModelNotInTeamError,
  TeamNotFoundInOrgError,
} from 'src/domain/models/application/models.errors';
import type { PermittedModel } from 'src/domain/models/domain/permitted-model.entity';
import { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { PermittedModelScope } from 'src/domain/models/domain/value-objects/permitted-model-scope.enum';
import { randomUUID } from 'crypto';
import { TeamPermittedModelValidator } from 'src/domain/models/application/services/team-permitted-model-validator.service';

const selectionsRepository = { setModel: jest.fn() };

describe('SetTeamDefaultModelUseCase', () => {
  afterEach(() => jest.clearAllMocks());

  let useCase: SetTeamDefaultModelUseCase;
  let permittedModelsRepository: jest.Mocked<PermittedModelsRepository>;
  let getTeamUseCase: jest.Mocked<GetTeamUseCase>;
  let contextService: jest.Mocked<ContextService>;

  const orgId = randomUUID();

  const userId = randomUUID();
  const teamId = randomUUID();
  const permittedModelId = randomUUID();

  const languageModel = new LanguageModel({
    id: randomUUID(),
    name: 'claude-3-5-sonnet',
    aliases: ['claude-3-5-sonnet'],
    provider: ModelProvider.ANTHROPIC,
    displayName: 'Claude 3.5 Sonnet',
    canStream: true,
    canUseTools: true,
    isReasoning: false,
    canVision: true,
    contextWindowSize: 128_000,
    isArchived: false,
  });

  function makeTeamPermittedModel(): PermittedModel {
    return new PermittedLanguageModel({
      id: permittedModelId,
      model: languageModel,
      orgId,
      scope: PermittedModelScope.TEAM,
      scopeId: teamId,
    });
  }

  beforeEach(async () => {
    permittedModelsRepository = {
      findOne: jest.fn(),
    } as unknown as jest.Mocked<PermittedModelsRepository>;

    getTeamUseCase = {
      execute: jest
        .fn()
        .mockResolvedValue(
          new Team({ name: 'test-team', orgId, modelOverrideEnabled: false }),
        ),
    } as unknown as jest.Mocked<GetTeamUseCase>;

    contextService = {
      get: jest.fn(),
    } as unknown as jest.Mocked<ContextService>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SetTeamDefaultModelUseCase,
        TeamPermittedModelValidator,
        {
          provide: PermittedModelsRepository,
          useValue: permittedModelsRepository,
        },
        { provide: GetTeamUseCase, useValue: getTeamUseCase },
        { provide: ContextService, useValue: contextService },
        {
          provide: DefaultModelSelectionsRepository,
          useValue: selectionsRepository,
        },
      ],
    }).compile();

    useCase = module.get(SetTeamDefaultModelUseCase);
  });

  function setAdminContext(): void {
    contextService.get.mockImplementation((key) => {
      if (key === 'userId') return userId;
      if (key === 'orgId') return orgId;
      if (key === 'role') return UserRole.ADMIN;
      if (key === 'systemRole') return SystemRole.CUSTOMER;
      return undefined;
    });
  }

  it('should set the team default model for a valid team-scoped model', async () => {
    setAdminContext();
    const permittedModel = makeTeamPermittedModel();
    permittedModelsRepository.findOne.mockResolvedValue(permittedModel);

    const command = new SetTeamDefaultModelCommand(
      permittedModelId,
      orgId,
      teamId,
    );
    const result = await useCase.execute(command);

    expect(result.isDefault).toBe(true);
    expect(selectionsRepository.setModel).toHaveBeenCalledWith(
      { teamId },
      permittedModelId,
    );
  });

  it('should throw UnauthorizedAccessError for non-admin users', async () => {
    contextService.get.mockImplementation((key) => {
      if (key === 'userId') return userId;
      if (key === 'orgId') return orgId;
      if (key === 'role') return UserRole.USER;
      if (key === 'systemRole') return SystemRole.CUSTOMER;
      return undefined;
    });

    const command = new SetTeamDefaultModelCommand(
      permittedModelId,
      orgId,
      teamId,
    );
    await expect(useCase.execute(command)).rejects.toThrow(
      UnauthorizedAccessError,
    );
  });

  it('should throw TeamNotFoundInOrgError when team does not exist in org', async () => {
    setAdminContext();
    getTeamUseCase.execute.mockRejectedValue(new TeamNotFoundError(teamId));

    const command = new SetTeamDefaultModelCommand(
      permittedModelId,
      orgId,
      teamId,
    );
    await expect(useCase.execute(command)).rejects.toThrow(
      TeamNotFoundInOrgError,
    );
  });

  it('should throw PermittedModelNotFoundError when model does not exist', async () => {
    setAdminContext();
    permittedModelsRepository.findOne.mockResolvedValue(null);

    const command = new SetTeamDefaultModelCommand(
      permittedModelId,
      orgId,
      teamId,
    );
    await expect(useCase.execute(command)).rejects.toThrow(
      PermittedModelNotFoundError,
    );
  });

  it('should throw PermittedModelNotInTeamError when model is org-scoped', async () => {
    setAdminContext();
    const orgScopedModel = new PermittedLanguageModel({
      id: permittedModelId,
      model: languageModel,
      orgId,
      scope: PermittedModelScope.ORG,
    });
    permittedModelsRepository.findOne.mockResolvedValue(orgScopedModel);

    const command = new SetTeamDefaultModelCommand(
      permittedModelId,
      orgId,
      teamId,
    );
    await expect(useCase.execute(command)).rejects.toThrow(
      PermittedModelNotInTeamError,
    );
  });

  it('should throw PermittedModelNotInTeamError when model belongs to different team', async () => {
    setAdminContext();
    const otherTeamId = randomUUID();
    const otherTeamModel = new PermittedLanguageModel({
      id: permittedModelId,
      model: languageModel,
      orgId,
      scope: PermittedModelScope.TEAM,
      scopeId: otherTeamId,
    });
    permittedModelsRepository.findOne.mockResolvedValue(otherTeamModel);

    const command = new SetTeamDefaultModelCommand(
      permittedModelId,
      orgId,
      teamId,
    );
    await expect(useCase.execute(command)).rejects.toThrow(
      PermittedModelNotInTeamError,
    );
  });
});
