import { randomUUID } from 'crypto';
import type { ModelModeEntriesRepository } from 'src/domain/models/application/ports/model-mode-entries.repository.port';
import type { GetEffectiveLanguageModelsUseCase } from 'src/domain/models/application/use-cases/get-effective-language-models/get-effective-language-models.use-case';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ModelModeEntry } from 'src/domain/models/domain/model-mode-entry.entity';
import { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { GetFreeFallbackModelQuery } from './get-free-fallback-model.query';
import { GetFreeFallbackModelUseCase } from './get-free-fallback-model.use-case';

describe(GetFreeFallbackModelUseCase.name, () => {
  const orgId = randomUUID();
  const userId = randomUUID();

  function permit(
    name: string,
    {
      free = true,
      anonymousOnly = false,
      hasProviderFault = false,
      canVision = false,
    }: {
      free?: boolean;
      anonymousOnly?: boolean;
      hasProviderFault?: boolean;
      canVision?: boolean;
    },
  ): PermittedLanguageModel {
    return new PermittedLanguageModel({
      orgId,
      anonymousOnly,
      model: new LanguageModel({
        name,
        aliases: [name],
        displayName: name,
        provider: ModelProvider.MISTRAL,
        canStream: true,
        canUseTools: true,
        isReasoning: false,
        canVision,
        contextWindowSize: 128_000,
        isArchived: false,
        hasProviderFault,
        inputTokenCost: free ? 0 : 2,
        outputTokenCost: free ? 0 : 6,
      }),
    });
  }

  function autoEntries(...permits: PermittedLanguageModel[]): ModelModeEntry[] {
    return permits.map(
      ({ model }, position) =>
        new ModelModeEntry({
          mode: ModelMode.AUTO,
          model,
          position,
          enabled: true,
        }),
    );
  }

  function useCaseWith(
    permits: PermittedLanguageModel[],
    entries: ModelModeEntry[],
  ): GetFreeFallbackModelUseCase {
    return new GetFreeFallbackModelUseCase(
      {
        execute: jest
          .fn()
          .mockResolvedValue({ models: permits, overrideTeamIds: [] }),
      } as unknown as GetEffectiveLanguageModelsUseCase,
      {
        findByMode: jest.fn((mode: ModelMode) =>
          Promise.resolve(mode === ModelMode.AUTO ? entries : []),
        ),
      } as unknown as ModelModeEntriesRepository,
    );
  }

  const query = (isAnonymous = false) =>
    new GetFreeFallbackModelQuery(orgId, userId, isAnonymous);

  it('takes the first free Auto entry, never a paid one before it', async () => {
    const premium = permit('claude-opus', { free: false });
    const local = permit('mistral-small', {});
    const other = permit('llama', {});

    const fallback = await useCaseWith(
      [premium, local, other],
      autoEntries(premium, local, other),
    ).execute(query());

    expect(fallback).toBe(local);
  });

  it('prefers a healthy free Auto entry over a faulted one before it', async () => {
    const faulted = permit('mistral-small', { hasProviderFault: true });
    const healthy = permit('llama', {});

    const fallback = await useCaseWith(
      [faulted, healthy],
      autoEntries(faulted, healthy),
    ).execute(query());

    expect(fallback).toBe(healthy);
  });

  it("takes the user's first free model by name when no Auto entry is free", async () => {
    const premium = permit('claude-opus', { free: false });
    const teuken = permit('teuken', {});
    const apertus = permit('apertus', {});

    const fallback = await useCaseWith(
      [premium, teuken, apertus],
      autoEntries(premium),
    ).execute(query());

    expect(fallback).toBe(apertus);
  });

  it('returns none when the user may use no free model', async () => {
    const premium = permit('claude-opus', { free: false });

    await expect(
      useCaseWith([premium], autoEntries(premium)).execute(query()),
    ).resolves.toBeNull();
  });

  it('never returns an anonymous-only model for a run that is not anonymous', async () => {
    const anonymousOnly = permit('mistral-small', { anonymousOnly: true });

    await expect(
      useCaseWith([anonymousOnly], autoEntries(anonymousOnly)).execute(
        query(false),
      ),
    ).resolves.toBeNull();
    await expect(
      useCaseWith([anonymousOnly], autoEntries(anonymousOnly)).execute(
        query(true),
      ),
    ).resolves.toBe(anonymousOnly);
  });

  it('only offers a model that can see the images of the message', async () => {
    const textOnly = permit('mistral-small', {});
    const vision = permit('pixtral', { canVision: true });

    const fallback = await useCaseWith(
      [textOnly, vision],
      autoEntries(textOnly, vision),
    ).execute(new GetFreeFallbackModelQuery(orgId, userId, false, true));

    expect(fallback).toBe(vision);
  });
});
