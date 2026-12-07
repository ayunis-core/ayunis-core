import { randomUUID } from 'crypto';
import {
  LanguageModelRecord,
  EmbeddingModelRecord,
  ImageGenerationModelRecord,
} from 'src/domain/models/infrastructure/persistence/local-models/schema/model.record';
import { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import { ModelModeEntryRecord } from 'src/domain/models/infrastructure/persistence/local-model-mode-entries/schema/model-mode-entry.record';
import { LANGUAGE_MODEL_KEYS } from 'src/db/fixtures/minimal.fixture';
import { GlobalSeeder } from './base-seeder';
import { log } from 'src/db/scripts/utils/seed-log';
import type { SeedState } from 'src/db/scripts/seed-minimal/seed-state';
import type { LanguageModelKey } from 'src/db/scripts/seed-minimal/seed-types';
import type { LanguageModelFixture } from 'src/db/fixtures/minimal-fixture.types';

export class ModelSeeder extends GlobalSeeder {
  async seed(ctx: SeedState): Promise<void> {
    const [languageModels, embeddingModel, imageGenerationModel] =
      await Promise.all([
        this.seedLanguageModels(ctx),
        this.seedEmbeddingModel(ctx),
        this.seedImageGenerationModel(ctx),
      ]);
    await this.seedModelModes(ctx, languageModels);
    ctx.setModels({ ...languageModels, embeddingModel, imageGenerationModel });
  }

  private async seedModelModes(
    ctx: SeedState,
    languageModels: Record<LanguageModelKey, LanguageModelRecord>,
  ): Promise<void> {
    const repo = this.repo(ModelModeEntryRecord);
    for (const mode of Object.values(ModelMode)) {
      if (await repo.exists({ where: { mode } })) {
        log('Model mode', mode, false);
        continue;
      }

      await repo.save(
        ctx.fixture.modelModes[mode].map((key, position) =>
          repo.create({
            id: randomUUID(),
            mode,
            modelId: languageModels[key].id,
            position,
            enabled: true,
          }),
        ),
      );
      log('Model mode', mode, true);
    }
  }

  private async seedLanguageModels(
    ctx: SeedState,
  ): Promise<Record<LanguageModelKey, LanguageModelRecord>> {
    const entries = await Promise.all(
      LANGUAGE_MODEL_KEYS.map(
        async (key) =>
          [key, await this.seedLanguageModel(ctx.fixture[key])] as const,
      ),
    );
    return Object.fromEntries(entries) as Record<
      LanguageModelKey,
      LanguageModelRecord
    >;
  }

  private async seedLanguageModel(
    entry: LanguageModelFixture,
  ): Promise<LanguageModelRecord> {
    const { name, displayName, provider, ...capabilities } = entry;
    const record = await this.findOrCreate(
      this.repo(LanguageModelRecord),
      { name, provider },
      () => ({
        id: randomUUID(),
        name,
        aliases: [name],
        displayName,
        provider,
        ...capabilities,
      }),
      { entity: 'Language model', name },
    );
    await this.backfillTier(record, entry.tier);
    return record;
  }

  // Databases seeded before the fixture had tiers would leave Max empty.
  private async backfillTier(
    record: LanguageModelRecord,
    tier: LanguageModelFixture['tier'],
  ): Promise<void> {
    if (!tier || record.tier) return;

    record.tier = tier;
    await this.repo(LanguageModelRecord).save(record);
    log('Language model tier', `${record.name}=${tier}`, true);
  }

  private async seedEmbeddingModel(
    ctx: SeedState,
  ): Promise<EmbeddingModelRecord> {
    const { name, displayName, provider, dimensions } =
      ctx.fixture.embeddingModel;
    return this.findOrCreate(
      this.repo(EmbeddingModelRecord),
      { name, provider },
      () => ({ id: randomUUID(), name, displayName, provider, dimensions }),
      { entity: 'Embedding model', name },
    );
  }

  private async seedImageGenerationModel(
    ctx: SeedState,
  ): Promise<ImageGenerationModelRecord> {
    const repo = this.repo(ImageGenerationModelRecord);
    const { name, displayName, provider, inputTokenCost, outputTokenCost } =
      ctx.fixture.imageGenerationModel;

    const existing = await repo.findOne({ where: { name, provider } });
    if (existing) {
      const backfilled = await this.backfillPricing(
        existing,
        inputTokenCost,
        outputTokenCost,
      );
      log('Image generation model', existing.name, backfilled);
      return existing;
    }

    const created = await repo.save(
      repo.create({
        id: randomUUID(),
        name,
        displayName,
        provider,
        inputTokenCost,
        outputTokenCost,
      }),
    );
    log('Image generation model', created.name, true);
    return created;
  }

  private async backfillPricing(
    record: ImageGenerationModelRecord,
    inputTokenCost: number,
    outputTokenCost: number,
  ): Promise<boolean> {
    const needsInputCost = record.inputTokenCost === undefined;
    const needsOutputCost = record.outputTokenCost === undefined;
    if (!needsInputCost && !needsOutputCost) return false;

    if (needsInputCost) record.inputTokenCost = inputTokenCost;
    if (needsOutputCost) record.outputTokenCost = outputTokenCost;
    await this.repo(ImageGenerationModelRecord).save(record);
    return true;
  }
}
