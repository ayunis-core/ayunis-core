import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { Environment } from 'src/domain/environments/domain/environment.entity';
import { trimToUndefined } from 'src/common/util/trim-to-undefined';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreateEnvironmentDto {
  @ApiProperty({
    description:
      'Unique within the organization. Surrounding whitespace is removed.',
    example: 'Ratsprotokolle',
    maxLength: Environment.NAME_MAX_LENGTH,
  })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(Environment.NAME_MAX_LENGTH)
  name: string;

  @ApiPropertyOptional({
    description: 'What the environment contains and when to use it.',
    maxLength: Environment.DESCRIPTION_MAX_LENGTH,
  })
  @Transform(trimToUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(Environment.DESCRIPTION_MAX_LENGTH)
  description?: string;

  @ApiPropertyOptional({
    description:
      'Instructions from Ayunis Core for working in the environment.',
    maxLength: Environment.INSTRUCTIONS_MAX_LENGTH,
  })
  @Transform(trimToUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(Environment.INSTRUCTIONS_MAX_LENGTH)
  instructions?: string;
}
