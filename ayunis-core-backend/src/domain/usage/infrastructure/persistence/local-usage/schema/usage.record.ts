import {
  Entity,
  Column,
  Index,
  ManyToOne,
  Check,
  TableInheritance,
  ChildEntity,
} from 'typeorm';
import { BaseRecord } from 'src/common/db/base-record';
import { UUID } from 'crypto';
import { UserRecord } from 'src/iam/users/infrastructure/repositories/local/schema/user.record';
import { OrgRecord } from 'src/iam/orgs/infrastructure/repositories/local/schema/org.record';
import { ApiKeyRecord } from 'src/iam/api-keys/infrastructure/repositories/local/schema/api-key.record';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { AttributionType } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { ConsumptionKind } from 'src/domain/usage/domain/consumptions/consumption';

const decimalTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) =>
    value === null || value === undefined ? null : Number(value),
};

const eurRateColumnOptions = {
  type: 'decimal' as const,
  precision: 10,
  scale: 6,
  nullable: true,
  transformer: decimalTransformer,
};

/**
 * All costs and rates are in EUR. One table for every consumption kind;
 * each kind's quantity columns are required for that kind and empty for
 * the others.
 */
@Entity('usage')
@TableInheritance({
  column: { type: 'varchar', name: 'consumption_kind' },
})
@Index(['organizationId', 'createdAt'])
@Index(['userId', 'createdAt'])
@Index(['apiKeyId', 'createdAt'])
@Index(['provider', 'createdAt'])
@Index(['organizationId', 'provider', 'createdAt'])
@Check(`"attribution_type" = 'user' OR "userId" IS NULL`)
@Check(`"attribution_type" = 'api_key' OR "apiKeyId" IS NULL`)
@Check(`num_nonnulls("organizationId", "anonymous_organization_id") = 1`)
@Check(`"consumption_kind" IN ('tokens', 'audio', 'pages')`)
@Check(
  `CASE WHEN "consumption_kind" = 'tokens' THEN num_nulls("inputTokens", "outputTokens", "totalTokens") = 0 AND num_nonnulls("eur_per_million_input_tokens", "eur_per_million_output_tokens") <> 1 ELSE num_nonnulls("inputTokens", "outputTokens", "totalTokens", "eur_per_million_input_tokens", "eur_per_million_output_tokens") = 0 END`,
)
@Check(
  `CASE WHEN "consumption_kind" = 'audio' THEN "audio_seconds" IS NOT NULL ELSE num_nonnulls("audio_seconds", "eur_per_audio_minute") = 0 END`,
)
@Check(
  `CASE WHEN "consumption_kind" = 'pages' THEN "pages" IS NOT NULL ELSE num_nonnulls("pages", "eur_per_page") = 0 END`,
)
export abstract class UsageRecord extends BaseRecord {
  @Column({ nullable: true })
  userId: UUID | null;

  @ManyToOne(() => UserRecord, { nullable: true, onDelete: 'SET NULL' })
  user: UserRecord | null;

  @Column({ nullable: true })
  apiKeyId: UUID | null;

  @ManyToOne(() => ApiKeyRecord, { nullable: true, onDelete: 'SET NULL' })
  apiKey: ApiKeyRecord | null;

  /** `null` once the organization's usage is anonymised. */
  @Column({ type: 'uuid', nullable: true })
  organizationId: UUID | null;

  // RESTRICT, not CASCADE: an organization can only be deleted after its
  // usage was anonymised (AYC-2494).
  @ManyToOne(() => OrgRecord, { nullable: true, onDelete: 'RESTRICT' })
  organization: OrgRecord | null;

  /**
   * One random id per deleted organization, replacing `organizationId` when
   * its usage is anonymised. Varchar like `organizationId`, which takes the
   * type of `orgs.id`, so the two can be coalesced.
   */
  @Column({
    name: 'anonymous_organization_id',
    type: 'varchar',
    nullable: true,
  })
  anonymousOrganizationId: UUID | null;

  @Column({ name: 'attribution_type', type: 'enum', enum: AttributionType })
  attributionType: AttributionType;

  @Column({ type: 'enum', enum: UsageCategory })
  category: UsageCategory;

  @Column({
    type: 'enum',
    enum: ModelProvider,
  })
  provider: ModelProvider;

  @Column({ name: 'model_name', type: 'varchar' })
  modelName: string;

  /** Cost in EUR */
  @Column('decimal', {
    precision: 10,
    scale: 6,
    nullable: true,
    transformer: decimalTransformer,
  })
  cost: number | null;

  @Column('decimal', {
    precision: 16,
    scale: 6,
    nullable: true,
    transformer: decimalTransformer,
  })
  creditsConsumed: number | null;

  @Column('uuid')
  requestId: UUID;
}

@ChildEntity(ConsumptionKind.TOKENS)
export class TokenUsageRecord extends UsageRecord {
  @Column('integer')
  inputTokens: number;

  @Column('integer')
  outputTokens: number;

  @Column('integer')
  totalTokens: number;

  @Column({ ...eurRateColumnOptions, name: 'eur_per_million_input_tokens' })
  eurPerMillionInputTokens: number | null;

  @Column({ ...eurRateColumnOptions, name: 'eur_per_million_output_tokens' })
  eurPerMillionOutputTokens: number | null;
}

@ChildEntity(ConsumptionKind.AUDIO)
export class AudioUsageRecord extends UsageRecord {
  @Column({
    name: 'audio_seconds',
    type: 'decimal',
    precision: 12,
    scale: 3,
    transformer: decimalTransformer,
  })
  audioSeconds: number;

  @Column({ ...eurRateColumnOptions, name: 'eur_per_audio_minute' })
  eurPerAudioMinute: number | null;
}

@ChildEntity(ConsumptionKind.PAGES)
export class PageUsageRecord extends UsageRecord {
  @Column({ name: 'pages', type: 'integer' })
  pages: number;

  @Column({ ...eurRateColumnOptions, name: 'eur_per_page' })
  eurPerPage: number | null;
}
