import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsString,
  IsNotEmpty,
  IsEnum,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { MAX_CONTEXT_WINDOW_SIZE } from 'src/domain/models/domain/models/language.model';
import { ModelTier } from 'src/domain/models/domain/value-objects/model-tier.enum';
import { nullToUndefined } from 'src/common/util/null-to-undefined';
import { mustValidateTokenCosts } from 'src/domain/models/presenters/http/validation/token-cost-validation';

function trimEach({ value }: { value: unknown }): unknown {
  return Array.isArray(value)
    ? (value as unknown[]).map((item) =>
        typeof item === 'string' ? item.trim() : item,
      )
    : value;
}

function trimToUndefined({ value }: { value: unknown }): unknown {
  if (typeof value === 'string') {
    return value.trim() || undefined;
  }
  return value === null ? undefined : value;
}

export abstract class BaseLanguageModelRequestDto {
  @ApiProperty({
    description: 'The name of the model',
    example: 'gpt-4',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    type: 'string',
    isArray: true,
    description:
      'Stable public model IDs for the OpenAI-compatible API, each unique across the catalog. Keep them when swapping the provider model for a newer version. To rename one without breaking API clients, add the new alias first and remove the old one once clients have switched.',
    example: ['gpt-4'],
  })
  @Transform(trimEach)
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  aliases: string[];

  @ApiProperty({
    description: 'The provider of the model',
    enum: ModelProvider,
    example: ModelProvider.OPENAI,
  })
  @IsEnum(ModelProvider)
  provider: ModelProvider;

  @ApiProperty({
    description: 'The display name of the model',
    example: 'GPT-4',
  })
  @IsString()
  @IsNotEmpty()
  displayName: string;

  @ApiProperty({
    description: 'Whether the model supports streaming',
    example: true,
  })
  @IsBoolean()
  canStream: boolean;

  @ApiProperty({
    description: 'Whether the model supports tool use',
    example: true,
  })
  @IsBoolean()
  canUseTools: boolean;

  @ApiProperty({
    description: 'Whether the model has reasoning capabilities',
    example: false,
  })
  @IsBoolean()
  isReasoning: boolean;

  @ApiProperty({
    description: 'Whether the model supports vision (image processing)',
    example: false,
  })
  @IsBoolean()
  canVision: boolean;

  @ApiProperty({
    type: 'integer',
    description: 'Maximum context window size in tokens',
    example: 128000,
    minimum: 1,
    maximum: MAX_CONTEXT_WINDOW_SIZE,
  })
  @IsInt()
  @Min(1)
  @Max(MAX_CONTEXT_WINDOW_SIZE)
  contextWindowSize: number;

  @ApiProperty({
    description: 'Whether the model is archived',
    example: false,
  })
  @IsBoolean()
  isArchived: boolean;

  @ApiPropertyOptional({
    description:
      'Cost per million input tokens in EUR. Null for both costs removes the price; on update, omitting both keeps the stored price.',
    type: Number,
    nullable: true,
    example: 3,
    minimum: 0,
  })
  @ValidateIf(mustValidateTokenCosts)
  @IsNumber()
  @Min(0)
  inputTokenCost?: number | null;

  @ApiPropertyOptional({
    description:
      'Cost per million output tokens in EUR. Null for both costs removes the price; on update, omitting both keeps the stored price.',
    type: Number,
    nullable: true,
    example: 15,
    minimum: 0,
  })
  @ValidateIf(mustValidateTokenCosts)
  @IsNumber()
  @Min(0)
  outputTokenCost?: number | null;

  @ApiPropertyOptional({
    description:
      'Fair-use tier label assigned by super admins; drives which fair-use quota bucket the model consumes. Optional today — runtime fallback for untiered models is tracked in AYC-109.',
    enum: ModelTier,
    example: ModelTier.MEDIUM,
  })
  @Transform(nullToUndefined)
  @IsOptional()
  @IsEnum(ModelTier)
  tier?: ModelTier;

  @ApiPropertyOptional({
    description:
      'User-facing description of the model, shown in the model selector info card. Maintained by super admins.',
    example: 'Geeignet für komplexe Aufgaben und lange Dokumente.',
    maxLength: 500,
  })
  @Transform(trimToUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
