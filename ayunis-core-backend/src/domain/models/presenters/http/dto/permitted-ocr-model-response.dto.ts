import { ApiProperty } from '@nestjs/swagger';
import { UUID } from 'crypto';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';
import { BasePermittedModelResponseDto } from './base-permitted-model-response.dto';

export class PermittedOcrModelResponseDto extends BasePermittedModelResponseDto {
  @ApiProperty({
    type: 'string',
    description: 'The catalog model UUID',
  })
  modelId: UUID;

  @ApiProperty({
    type: 'string',
    enum: [ModelType.OCR],
    description: 'The type of the model (always ocr)',
  })
  type: ModelType.OCR;
}
