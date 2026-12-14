import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsString,
  Min,
  ValidateIf,
} from 'class-validator';
import { mustValidateTokenCosts } from 'src/domain/models/presenters/http/validation/token-cost-validation';
import { SUPPORTED_IMAGE_GENERATION_PROVIDERS } from 'src/domain/models/domain/models/image-generation.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';

export abstract class BaseImageGenerationModelRequestDto {
  @ApiProperty({
    description: 'The name of the model',
    example: 'gpt-image-1',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    description:
      'The provider of the model. Image-generation models are Azure-only in v1.',
    enum: SUPPORTED_IMAGE_GENERATION_PROVIDERS,
    example: ModelProvider.AZURE,
  })
  @IsIn(SUPPORTED_IMAGE_GENERATION_PROVIDERS)
  provider: ModelProvider;

  @ApiProperty({
    description: 'The display name of the model',
    example: 'GPT Image 1',
  })
  @IsString()
  @IsNotEmpty()
  displayName: string;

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
    example: 5,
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
    example: 40,
    minimum: 0,
  })
  @ValidateIf(mustValidateTokenCosts)
  @IsNumber()
  @Min(0)
  outputTokenCost?: number | null;
}
