import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsBoolean,
  IsNumber,
  Min,
  ValidateIf,
} from 'class-validator';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { EmbeddingDimensions } from 'src/domain/models/domain/value-objects/embedding-dimensions.enum';
import { mustValidateTokenCosts } from 'src/domain/models/presenters/http/validation/token-cost-validation';

export abstract class BaseEmbeddingModelRequestDto {
  @ApiProperty({
    description: 'The name of the model',
    example: 'text-embedding-3-small',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    description: 'The provider of the model',
    enum: ModelProvider,
    example: ModelProvider.OPENAI,
  })
  @IsEnum(ModelProvider)
  provider: ModelProvider;

  @ApiProperty({
    description: 'The display name of the model',
    example: 'Text Embedding 3 Small',
  })
  @IsString()
  @IsNotEmpty()
  displayName: string;

  @ApiProperty({
    description: 'The dimensions of the embedding',
    enum: EmbeddingDimensions,
    example: EmbeddingDimensions.DIMENSION_1536,
  })
  @IsEnum(EmbeddingDimensions)
  dimensions: EmbeddingDimensions;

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
    example: 0.13,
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
    example: 0,
    minimum: 0,
  })
  @ValidateIf(mustValidateTokenCosts)
  @IsNumber()
  @Min(0)
  outputTokenCost?: number | null;
}
