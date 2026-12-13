import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UUID } from 'crypto';
import { MAX_CONTEXT_WINDOW_SIZE } from 'src/domain/models/domain/models/language.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { ModelTier } from 'src/domain/models/domain/value-objects/model-tier.enum';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';

export class LanguageModelResponseDto {
  @ApiProperty({
    type: 'string',
    format: 'uuid',
    description: 'The unique identifier of the model',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: UUID;

  @ApiProperty({
    type: 'string',
    description: 'The name of the model',
    example: 'gpt-4',
  })
  name: string;

  @ApiProperty({
    type: 'string',
    isArray: true,
    description:
      'Stable public model IDs for the OpenAI-compatible API, each unique across the catalog',
    example: ['gpt-4'],
  })
  aliases: string[];

  @ApiProperty({
    type: 'string',
    enum: Object.values(ModelProvider),
    description: 'The provider of the model',
    example: ModelProvider.OPENAI,
  })
  provider: ModelProvider;

  @ApiProperty({
    type: 'string',
    description: 'The display name of the model',
    example: 'GPT-4',
  })
  displayName: string;

  @ApiProperty({
    type: 'string',
    enum: [ModelType.LANGUAGE],
    description: 'The type of the model (always language)',
  })
  type: ModelType.LANGUAGE;

  @ApiProperty({
    type: 'boolean',
    description: 'Whether the model is archived',
    example: false,
  })
  isArchived: boolean;

  @ApiProperty({
    type: 'boolean',
    description: 'Whether the model supports streaming',
    example: true,
  })
  canStream: boolean;

  @ApiProperty({
    type: 'boolean',
    description: 'Whether the model supports tool use',
    example: true,
  })
  canUseTools: boolean;

  @ApiProperty({
    type: 'boolean',
    description: 'Whether the model has reasoning capabilities',
    example: false,
  })
  isReasoning: boolean;

  @ApiProperty({
    type: 'boolean',
    description: 'Whether the model supports vision (image processing)',
    example: false,
  })
  canVision: boolean;

  @ApiProperty({
    type: 'integer',
    description: 'Maximum context window size in tokens',
    example: 128000,
    minimum: 1,
    maximum: MAX_CONTEXT_WINDOW_SIZE,
  })
  contextWindowSize: number;

  @ApiProperty({
    type: 'boolean',
    description:
      'Whether the upstream provider currently has a known fault for this model',
    example: false,
  })
  hasProviderFault: boolean;

  @ApiProperty({
    type: 'string',
    format: 'date-time',
    description: 'The date the model was created',
  })
  createdAt: Date;

  @ApiProperty({
    type: 'string',
    format: 'date-time',
    description: 'The date the model was last updated',
  })
  updatedAt: Date;

  @ApiPropertyOptional({
    type: 'number',
    description: 'Cost per million input tokens in EUR',
    example: 3,
  })
  inputTokenCost?: number;

  @ApiPropertyOptional({
    type: 'number',
    description: 'Cost per million output tokens in EUR',
    example: 15,
  })
  outputTokenCost?: number;

  @ApiPropertyOptional({
    enum: ModelTier,
    description:
      'Fair-use tier label assigned by super admins; drives quota bucket selection. Optional today — runtime fallback for untiered models is tracked in AYC-109.',
    example: ModelTier.MEDIUM,
  })
  tier?: ModelTier;

  @ApiPropertyOptional({
    type: 'string',
    description:
      'User-facing description of the model, shown in the model selector info card. Maintained by super admins.',
    example: 'Geeignet für komplexe Aufgaben und lange Dokumente.',
  })
  description?: string;
}
