import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsNotEmpty, IsString } from 'class-validator';
import { SUPPORTED_OCR_PROVIDERS } from 'src/domain/models/application/services/model-policy.service';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';

export abstract class BaseOcrModelRequestDto {
  @ApiProperty({
    description: 'The provider model ID',
    example: 'mistral-ocr-latest',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    description: 'The provider of the model',
    enum: SUPPORTED_OCR_PROVIDERS,
    example: ModelProvider.MISTRAL,
  })
  @IsIn(SUPPORTED_OCR_PROVIDERS)
  provider: ModelProvider;

  @ApiProperty({
    description: 'The display name of the model',
    example: 'Mistral OCR',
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
}
