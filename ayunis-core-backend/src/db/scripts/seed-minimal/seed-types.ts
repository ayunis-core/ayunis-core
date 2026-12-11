import type {
  LanguageModelRecord,
  EmbeddingModelRecord,
  ImageGenerationModelRecord,
} from 'src/domain/models/infrastructure/persistence/local-models/schema/model.record';
import type { LanguageModelKey } from 'src/db/fixtures/minimal-fixture.types';
import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';

export type {
  OrgFixture,
  AdminFixture,
  MemberFixture,
  SubscriptionFixture,
  AcademyChapterFixture,
  AcademyCompletionFixture,
  KnowledgeBaseFixture,
  SeedDocumentFixture,
  SkillFixture,
  WorkspaceFixture,
  LanguageModelKey,
} from 'src/db/fixtures/minimal-fixture.types';

export type SeededModels = Record<LanguageModelKey, LanguageModelRecord> & {
  embeddingModel: EmbeddingModelRecord;
  imageGenerationModel: ImageGenerationModelRecord;
};

export interface UsageSeedModel {
  name: string;
  provider: ModelProvider;
  inputTokenCost?: number | null;
  outputTokenCost?: number | null;
}
