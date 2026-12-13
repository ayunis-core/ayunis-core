import { PersonalSkill } from 'src/domain/skills/domain/personal-skill.entity';
import { MarketplaceSkillInstallationService } from './marketplace-skill-installation.service';
import type { GetMarketplaceSkillUseCase } from 'src/domain/marketplace/application/use-cases/get-marketplace-skill/get-marketplace-skill.use-case';
import type { ListPreInstalledMarketplaceSkillsUseCase } from 'src/domain/marketplace/application/use-cases/list-pre-installed-marketplace-skills/list-pre-installed-marketplace-skills.use-case';
import type { CreateSkillWithUniqueNameUseCase } from 'src/domain/skills/application/use-cases/create-skill-with-unique-name/create-skill-with-unique-name.use-case';
import type {
  SkillListResponseDto,
  SkillResponseDto,
} from 'src/common/clients/marketplace/generated/ayunisMarketplaceAPI.schemas';

import type { UUID } from 'crypto';
import { MarketplaceSkillNotFoundError } from 'src/domain/marketplace/application/marketplace.errors';
import { CreateSkillWithUniqueNameCommand } from 'src/domain/skills/application/use-cases/create-skill-with-unique-name/create-skill-with-unique-name.command';

const USER_ID = '550e8400-e29b-41d4-a716-446655440000' as UUID;

const marketplaceSkill: SkillResponseDto = {
  id: 'mp-skill-id',
  identifier: 'meeting-summarizer',
  name: 'Meeting Summarizer',
  shortDescription: 'Summarize meetings and extract action items',
  aiDescription: 'AI description for meeting summarizer',
  instructions:
    'You are a meeting summarization assistant. Analyze meeting notes.',
  skillCategoryId: null,
  iconName: null,
} as SkillResponseDto;

describe('MarketplaceSkillInstallationService', () => {
  let service: MarketplaceSkillInstallationService;
  let getMarketplaceSkillUseCase: jest.Mocked<GetMarketplaceSkillUseCase>;
  let createSkillWithUniqueNameUseCase: jest.Mocked<CreateSkillWithUniqueNameUseCase>;
  let listPreInstalledMarketplaceSkillsUseCase: jest.Mocked<ListPreInstalledMarketplaceSkillsUseCase>;

  beforeEach(() => {
    getMarketplaceSkillUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<GetMarketplaceSkillUseCase>;

    createSkillWithUniqueNameUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<CreateSkillWithUniqueNameUseCase>;

    listPreInstalledMarketplaceSkillsUseCase = {
      execute: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<ListPreInstalledMarketplaceSkillsUseCase>;

    service = new MarketplaceSkillInstallationService(
      getMarketplaceSkillUseCase,
      createSkillWithUniqueNameUseCase,
      listPreInstalledMarketplaceSkillsUseCase,
    );
  });

  it('should fetch marketplace skill and delegate creation to CreateSkillWithUniqueNameUseCase', async () => {
    const createdSkill = new PersonalSkill({
      name: 'Meeting Summarizer',
      shortDescription: 'AI description for meeting summarizer',
      instructions:
        'You are a meeting summarization assistant. Analyze meeting notes.',
      marketplaceIdentifier: 'meeting-summarizer',
      userId: USER_ID,
    });

    getMarketplaceSkillUseCase.execute.mockResolvedValue(marketplaceSkill);
    createSkillWithUniqueNameUseCase.execute.mockResolvedValue(createdSkill);

    const result = await service.installFromMarketplace(
      'meeting-summarizer',
      USER_ID,
    );

    expect(result.name).toBe('Meeting Summarizer');
    expect(result.shortDescription).toBe(
      'AI description for meeting summarizer',
    );
    expect(result.instructions).toBe(
      'You are a meeting summarization assistant. Analyze meeting notes.',
    );
    expect(result.marketplaceIdentifier).toBe('meeting-summarizer');
    expect(result).toMatchObject({ userId: USER_ID });
    expect(createSkillWithUniqueNameUseCase.execute).toHaveBeenCalledWith(
      new CreateSkillWithUniqueNameCommand({
        name: 'Meeting Summarizer',
        // The installed skill's trigger must come from the marketplace
        // aiDescription (shown to the LLM), not the marketing shortDescription
        shortDescription: 'AI description for meeting summarizer',
        instructions:
          'You are a meeting summarization assistant. Analyze meeting notes.',
        marketplaceIdentifier: 'meeting-summarizer',
        userId: USER_ID,
      }),
    );
  });

  it('should propagate MarketplaceSkillNotFoundError when skill does not exist', async () => {
    getMarketplaceSkillUseCase.execute.mockRejectedValue(
      new MarketplaceSkillNotFoundError('nonexistent-skill'),
    );

    await expect(
      service.installFromMarketplace('nonexistent-skill', USER_ID),
    ).rejects.toThrow(MarketplaceSkillNotFoundError);

    expect(createSkillWithUniqueNameUseCase.execute).not.toHaveBeenCalled();
  });

  it('should propagate creation failure from CreateSkillWithUniqueNameUseCase', async () => {
    getMarketplaceSkillUseCase.execute.mockResolvedValue(marketplaceSkill);
    createSkillWithUniqueNameUseCase.execute.mockRejectedValue(
      new Error('Unique constraint violation'),
    );

    await expect(
      service.installFromMarketplace('meeting-summarizer', USER_ID),
    ).rejects.toThrow('Unique constraint violation');
  });

  describe('installAllPreInstalled', () => {
    const makeSkillSummary = (
      identifier: string,
      name: string,
    ): SkillListResponseDto =>
      ({
        id: `skill-${identifier}`,
        identifier,
        name,
        shortDescription: `Short desc for ${name}`,
      }) as SkillListResponseDto;

    const setupInstallMocks = (): void => {
      getMarketplaceSkillUseCase.execute.mockImplementation(async (query) => ({
        ...marketplaceSkill,
        identifier: query.identifier,
        name: query.identifier,
      }));
      createSkillWithUniqueNameUseCase.execute.mockImplementation(
        async (command) =>
          new PersonalSkill({
            name: command.name,
            shortDescription: command.shortDescription,
            instructions: command.instructions,
            marketplaceIdentifier: command.marketplaceIdentifier,
            userId: command.userId,
          }),
      );
    };

    it('should install all pre-installed skills and return success count', async () => {
      const skills = [
        makeSkillSummary('email-writer', 'Email Writer'),
        makeSkillSummary('meeting-notes', 'Meeting Notes'),
      ];
      listPreInstalledMarketplaceSkillsUseCase.execute.mockResolvedValue(
        skills,
      );
      setupInstallMocks();

      const count = await service.installAllPreInstalled(USER_ID);

      expect(count).toBe(2);
      expect(
        listPreInstalledMarketplaceSkillsUseCase.execute,
      ).toHaveBeenCalled();
    });

    it('should return zero when marketplace returns empty array', async () => {
      listPreInstalledMarketplaceSkillsUseCase.execute.mockResolvedValue([]);

      const count = await service.installAllPreInstalled(USER_ID);

      expect(count).toBe(0);
      expect(getMarketplaceSkillUseCase.execute).not.toHaveBeenCalled();
    });

    it('should continue installing remaining skills when one fails', async () => {
      const skills = [
        makeSkillSummary('failing-skill', 'Failing Skill'),
        makeSkillSummary('working-skill', 'Working Skill'),
      ];
      listPreInstalledMarketplaceSkillsUseCase.execute.mockResolvedValue(
        skills,
      );

      getMarketplaceSkillUseCase.execute
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          ...marketplaceSkill,
          identifier: 'working-skill',
          name: 'Working Skill',
        });
      createSkillWithUniqueNameUseCase.execute.mockImplementation(
        async (command) =>
          new PersonalSkill({
            name: command.name,
            shortDescription: command.shortDescription,
            instructions: command.instructions,
            marketplaceIdentifier: command.marketplaceIdentifier,
            userId: command.userId,
          }),
      );

      const count = await service.installAllPreInstalled(USER_ID);

      expect(count).toBe(1);
    });

    it('should return zero and not throw when marketplace is unavailable', async () => {
      listPreInstalledMarketplaceSkillsUseCase.execute.mockRejectedValue(
        new Error('Marketplace down'),
      );

      const count = await service.installAllPreInstalled(USER_ID);

      expect(count).toBe(0);
      expect(getMarketplaceSkillUseCase.execute).not.toHaveBeenCalled();
    });
  });
});
