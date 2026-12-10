import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';
import { BaseRecord } from 'src/common/db/base-record';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { EmbeddingDimensions } from 'src/domain/models/domain/value-objects/embedding-dimensions.enum';
import {
  Check,
  Column,
  Entity,
  Index,
  TableInheritance,
  ChildEntity,
} from 'typeorm';

const tokenCostColumnOptions = {
  type: 'decimal' as const,
  precision: 10,
  scale: 6,
  nullable: true,
  transformer: {
    to: (value?: number | null) => value,
    // Normalize NULL rows to `undefined`, the domain's "unpriced", so
    // downstream arithmetic cannot silently coerce `null` to 0. Writes use
    // `null`: TypeORM skips `undefined` properties, which would keep a
    // removed price.
    from: (value: string | null) =>
      value === null ? undefined : Number(value),
  },
};

@Entity({ name: 'models' })
@TableInheritance({ column: { type: 'varchar', name: 'type' } })
@Index(['name', 'provider'], { unique: true })
@Check(`"type" <> 'language' OR "contextWindowSize" IS NOT NULL`)
@Check(`"type" <> 'language' OR COALESCE(cardinality("aliases"), 0) > 0`)
export abstract class ModelRecord extends BaseRecord {
  @Column()
  name: string;

  @Column({
    type: 'enum',
    enum: ModelProvider,
  })
  provider: ModelProvider;

  @Column()
  displayName: string;

  @Column({
    type: 'boolean',
    default: false,
  })
  isArchived: boolean;
}

@ChildEntity(ModelType.LANGUAGE)
export class LanguageModelRecord extends ModelRecord {
  // Nullable because the table is shared with embedding and image-generation
  // models; the class-level check requires at least one for language models.
  // LocalModelsRepository keeps each alias unique across the catalog.
  @Column({
    type: 'varchar',
    array: true,
    nullable: true,
  })
  aliases: string[];

  @Column({
    type: 'boolean',
    default: true,
  })
  canStream: boolean;

  @Column({
    type: 'boolean',
    default: true,
  })
  canUseTools: boolean;

  @Column({
    type: 'boolean',
    default: false,
  })
  isReasoning: boolean;

  @Column({
    type: 'boolean',
    default: false,
  })
  canVision: boolean;

  // Nullable because the table is shared with embedding and image-generation
  // models; the class-level check requires it for language models.
  @Column({
    type: 'integer',
    nullable: true,
  })
  contextWindowSize: number;

  @Column({
    type: 'boolean',
    default: false,
  })
  hasProviderFault: boolean;

  @Column(tokenCostColumnOptions)
  inputTokenCost?: number | null;

  @Column(tokenCostColumnOptions)
  outputTokenCost?: number | null;

  // Stored as varchar (not a Postgres enum) on purpose: adding new tiers later
  // should not require an `ALTER TYPE` migration. The allow-list in
  // ModelMapper.parseTier defends against stray values when reading.
  @Column({
    type: 'varchar',
    nullable: true,
  })
  tier?: string | null;

  @Column({
    type: 'text',
    nullable: true,
  })
  description?: string | null;
}

@ChildEntity(ModelType.EMBEDDING)
export class EmbeddingModelRecord extends ModelRecord {
  @Column({
    type: 'integer',
  })
  dimensions: EmbeddingDimensions;

  @Column(tokenCostColumnOptions)
  inputTokenCost?: number | null;

  @Column(tokenCostColumnOptions)
  outputTokenCost?: number | null;
}

@ChildEntity(ModelType.IMAGE_GENERATION)
export class ImageGenerationModelRecord extends ModelRecord {
  @Column(tokenCostColumnOptions)
  inputTokenCost?: number | null;

  @Column(tokenCostColumnOptions)
  outputTokenCost?: number | null;
}

@ChildEntity(ModelType.OCR)
export class OcrModelRecord extends ModelRecord {}
