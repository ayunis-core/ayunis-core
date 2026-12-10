import { ApiProperty } from '@nestjs/swagger';
import { UUID } from 'crypto';
import { SUPPORTED_OCR_PROVIDERS } from 'src/domain/models/application/services/model-policy.service';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';

export class OcrModelResponseDto {
  @ApiProperty({
    type: 'string',
    format: 'uuid',
    description: 'The unique identifier of the model',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: UUID;

  @ApiProperty({
    type: 'string',
    description: 'The provider model ID',
    example: 'mistral-ocr-latest',
  })
  name: string;

  @ApiProperty({
    type: 'string',
    enum: SUPPORTED_OCR_PROVIDERS,
    description: 'The provider of the model',
    example: ModelProvider.MISTRAL,
  })
  provider: ModelProvider;

  @ApiProperty({
    type: 'string',
    description: 'The display name of the model',
    example: 'Mistral OCR',
  })
  displayName: string;

  @ApiProperty({
    type: 'string',
    enum: [ModelType.OCR],
    description: 'The type of the model (always ocr)',
  })
  type: ModelType.OCR;

  @ApiProperty({
    type: 'boolean',
    description: 'Whether the model is archived',
    example: false,
  })
  isArchived: boolean;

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
}
