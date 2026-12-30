import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Environment } from 'src/domain/environments/domain/environment.entity';
import { EnvironmentAssignmentsDto } from './environment-assignments.dto';
import { EnvironmentConfirmationsDto } from './environment-confirmations.dto';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const trimToNull = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || null : value;

/** Omitted fields stay as they are. */
export class UpdateEnvironmentDto {
  @ApiPropertyOptional({
    description:
      'Unique within the organization. Surrounding whitespace is removed.',
    maxLength: Environment.NAME_MAX_LENGTH,
  })
  // ValidateIf instead of IsOptional so an explicit null is rejected.
  @ValidateIf((dto: UpdateEnvironmentDto) => dto.name !== undefined)
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(Environment.NAME_MAX_LENGTH)
  name?: string;

  @ApiPropertyOptional({
    description: 'Send null or an empty string to remove it.',
    maxLength: Environment.DESCRIPTION_MAX_LENGTH,
    type: String,
    nullable: true,
  })
  @Transform(trimToNull)
  @ValidateIf(
    (dto: UpdateEnvironmentDto) =>
      dto.description !== undefined && dto.description !== null,
  )
  @IsString()
  @MaxLength(Environment.DESCRIPTION_MAX_LENGTH)
  description?: string | null;

  @ApiPropertyOptional({
    description: 'Send null or an empty string to remove them.',
    maxLength: Environment.INSTRUCTIONS_MAX_LENGTH,
    type: String,
    nullable: true,
  })
  @Transform(trimToNull)
  @ValidateIf(
    (dto: UpdateEnvironmentDto) =>
      dto.instructions !== undefined && dto.instructions !== null,
  )
  @IsString()
  @MaxLength(Environment.INSTRUCTIONS_MAX_LENGTH)
  instructions?: string | null;

  @ApiPropertyOptional({
    description: 'Replaces every assignment of the environment.',
    type: EnvironmentAssignmentsDto,
  })
  @ValidateIf((dto: UpdateEnvironmentDto) => dto.assignments !== undefined)
  @ValidateNested()
  @Type(() => EnvironmentAssignmentsDto)
  assignments?: EnvironmentAssignmentsDto;

  @ApiPropertyOptional({
    description:
      'Replaces which tools wait for confirmation; applies from the next message in every chat.',
    type: EnvironmentConfirmationsDto,
  })
  @ValidateIf((dto: UpdateEnvironmentDto) => dto.confirmations !== undefined)
  @ValidateNested()
  @Type(() => EnvironmentConfirmationsDto)
  confirmations?: EnvironmentConfirmationsDto;
}
