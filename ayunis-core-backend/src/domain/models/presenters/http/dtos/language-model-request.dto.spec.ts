import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { CreateLanguageModelRequestDto } from './create-language-model-request.dto';
import { UpdateLanguageModelRequestDto } from './update-language-model-request.dto';

const inputWithoutContextWindow = {
  name: 'gpt-4o',
  aliases: ['gpt-4o'],
  provider: ModelProvider.AZURE,
  displayName: 'GPT-4o',
  canStream: true,
  canUseTools: true,
  isReasoning: false,
  canVision: true,
  isArchived: false,
};

const validInput = { ...inputWithoutContextWindow, contextWindowSize: 128_000 };

describe('language model provider fault request validation', () => {
  it.each([CreateLanguageModelRequestDto, UpdateLanguageModelRequestDto])(
    '%s accepts an omitted provider fault status for backward compatibility',
    async (Dto) => {
      const dto = plainToInstance(Dto, validInput);

      await expect(validate(dto)).resolves.toHaveLength(0);
    },
  );

  it.each([CreateLanguageModelRequestDto, UpdateLanguageModelRequestDto])(
    '%s accepts an explicit boolean provider fault status',
    async (Dto) => {
      const dto = plainToInstance(Dto, {
        ...validInput,
        hasProviderFault: true,
      });

      await expect(validate(dto)).resolves.toHaveLength(0);
    },
  );

  it.each([CreateLanguageModelRequestDto, UpdateLanguageModelRequestDto])(
    '%s rejects a non-boolean provider fault status',
    async (Dto) => {
      const dto = plainToInstance(Dto, {
        ...validInput,
        hasProviderFault: 'yes',
      });

      const errors = await validate(dto);

      expect(errors.map(({ property }) => property)).toContain(
        'hasProviderFault',
      );
    },
  );
});

describe('language model alias request validation', () => {
  it.each([CreateLanguageModelRequestDto, UpdateLanguageModelRequestDto])(
    '%s trims each alias so API clients can match it exactly',
    async (Dto) => {
      const dto = plainToInstance(Dto, {
        ...validInput,
        aliases: [' ayunis-gpt ', 'gpt-4o'],
      });

      await expect(validate(dto)).resolves.toHaveLength(0);
      expect(dto.aliases).toEqual(['ayunis-gpt', 'gpt-4o']);
    },
  );

  it.each([
    ['no alias', []],
    ['a blank alias', ['gpt-4o', '   ']],
    ['an alias listed twice after trimming', ['gpt-4o', ' gpt-4o']],
  ])('rejects %s', async (_case, aliases) => {
    const dto = plainToInstance(CreateLanguageModelRequestDto, {
      ...validInput,
      aliases,
    });

    const errors = await validate(dto);

    expect(errors.map(({ property }) => property)).toEqual(['aliases']);
  });
});

describe('language model context window request validation', () => {
  it.each([CreateLanguageModelRequestDto, UpdateLanguageModelRequestDto])(
    '%s rejects an omitted context window size',
    async (Dto) => {
      const dto = plainToInstance(Dto, inputWithoutContextWindow);

      const errors = await validate(dto);

      expect(errors.map(({ property }) => property)).toContain(
        'contextWindowSize',
      );
    },
  );

  it.each([CreateLanguageModelRequestDto, UpdateLanguageModelRequestDto])(
    '%s accepts a positive integer context window size',
    async (Dto) => {
      const dto = plainToInstance(Dto, {
        ...validInput,
        contextWindowSize: 128_000,
      });

      await expect(validate(dto)).resolves.toHaveLength(0);
      expect(dto).toHaveProperty('contextWindowSize', 128_000);
    },
  );

  it.each([CreateLanguageModelRequestDto, UpdateLanguageModelRequestDto])(
    '%s rejects a null context window size',
    async (Dto) => {
      const dto = plainToInstance(Dto, {
        ...validInput,
        contextWindowSize: null,
      });

      const errors = await validate(dto);

      expect(errors.map(({ property }) => property)).toContain(
        'contextWindowSize',
      );
    },
  );

  it.each([0, -1, 1.5, 2_147_483_648, '128000'])(
    'rejects an invalid context window size of %p',
    async (contextWindowSize) => {
      const dto = plainToInstance(CreateLanguageModelRequestDto, {
        ...validInput,
        contextWindowSize,
      });

      const errors = await validate(dto);

      expect(errors.map(({ property }) => property)).toContain(
        'contextWindowSize',
      );
    },
  );
});
