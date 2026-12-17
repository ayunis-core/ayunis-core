import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UUID } from 'crypto';
import { MAX_CONTEXT_WINDOW_SIZE } from 'src/domain/models/domain/models/language.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { ModelTier } from 'src/domain/models/domain/value-objects/model-tier.enum';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';

export class ModelWithConfigResponseDto {
  @ApiProperty({
    type: 'string',
    description: 'The id of the model',
  })
  modelId: UUID;

  @ApiProperty({
    type: 'string',
    description: 'The id of the model. Null if the model is not permitted.',
    nullable: true,
  })
  permittedModelId?: UUID;

  @ApiProperty({
    type: 'string',
    description: 'The name of the model',
  })
  name: string;

  @ApiProperty({
    type: 'string',
    enum: Object.values(ModelProvider),
    description: 'The provider of the model',
  })
  provider: ModelProvider;

  @ApiProperty({
    type: 'string',
    description: 'The display name of the model',
  })
  displayName: string;

  @ApiProperty({
    type: 'string',
    enum: Object.values(ModelType),
    description: 'The type of the model',
  })
  type: ModelType;

  @ApiProperty({
    type: 'boolean',
    description: 'Whether the model can stream',
  })
  canStream: boolean;

  @ApiProperty({
    type: 'boolean',
    description: 'Whether the model can reason',
  })
  isReasoning: boolean;

  @ApiProperty({
    type: 'boolean',
    description: 'Whether the model can use tools',
  })
  canUseTools: boolean;

  @ApiProperty({
    type: 'boolean',
    description: 'Whether the model supports vision (image processing)',
  })
  canVision: boolean;

  @ApiPropertyOptional({
    type: 'string',
    isArray: true,
    description:
      'Model IDs for the OpenAI-compatible API. Undefined for non-language models.',
  })
  aliases?: string[];

  @ApiPropertyOptional({
    type: 'integer',
    description:
      'Maximum context window size in tokens. Undefined for non-language models.',
    minimum: 1,
    maximum: MAX_CONTEXT_WINDOW_SIZE,
  })
  contextWindowSize?: number;

  @ApiProperty({
    type: 'boolean',
    description: 'Whether the model is permitted to be used',
  })
  isPermitted: boolean;

  @ApiProperty({
    type: 'boolean',
    description:
      'False when the model is archived or its provider is not configured. Only permitted embedding and image-generation models are listed while unavailable, so admins can remove them; they cannot be enabled.',
  })
  isAvailable: boolean;

  @ApiProperty({
    type: 'boolean',
    description: 'Whether the model is the default model',
  })
  isDefault: boolean;

  @ApiProperty({
    type: 'boolean',
    description:
      'Whether this model enforces anonymous mode. Null if not permitted.',
    nullable: true,
  })
  anonymousOnly?: boolean;

  @ApiProperty({
    type: 'boolean',
    description:
      "Whether runs on this model may use the user's memory. Null if not permitted.",
    nullable: true,
  })
  memoryAccess?: boolean;

  @ApiProperty({
    type: 'boolean',
    description:
      "Whether runs on this model may list, search and read the user's earlier chats. Null if not permitted.",
    nullable: true,
  })
  chatHistoryAccess?: boolean;

  @ApiPropertyOptional({
    enum: ModelTier,
    description:
      "Performance tier assigned by super admins; shown to users as the model's category, and Max mode accepts only high-tier models. Undefined for embedding models and untiered language models.",
    example: ModelTier.MEDIUM,
  })
  tier?: ModelTier;

  @ApiPropertyOptional({
    type: 'string',
    description:
      'User-facing description of the model, shown in the model selector info card. Maintained by super admins.',
  })
  description?: string;
}
