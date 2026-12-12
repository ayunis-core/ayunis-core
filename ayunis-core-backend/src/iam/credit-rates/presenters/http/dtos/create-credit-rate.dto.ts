import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import {
  CREDIT_RATE_NAME_MAX_LENGTH,
  CREDITS_PER_EURO_DECIMAL_PLACES,
  MAX_CREDITS_PER_EURO,
} from 'src/iam/credit-rates/domain/credit-rate.entity';

export class CreateCreditRateDto {
  @ApiProperty({
    description: 'Unique name. Surrounding whitespace is removed.',
    example: 'Municipal discount',
    maxLength: CREDIT_RATE_NAME_MAX_LENGTH,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(CREDIT_RATE_NAME_MAX_LENGTH)
  name: string;

  @ApiProperty({
    description: `Credits per euro of cost. Must be above 0, with at most ${CREDITS_PER_EURO_DECIMAL_PLACES} decimal places.`,
    example: 1000,
    maximum: MAX_CREDITS_PER_EURO,
  })
  @IsNumber({ maxDecimalPlaces: CREDITS_PER_EURO_DECIMAL_PLACES })
  @IsPositive()
  @Max(MAX_CREDITS_PER_EURO)
  creditsPerEuro: number;

  @ApiPropertyOptional({
    description:
      'Make this the default credit rate, which new organizations get. The previous default loses the mark. Defaults to false.',
    example: false,
  })
  // ValidateIf instead of IsOptional so an explicit null is rejected.
  @ValidateIf((dto: CreateCreditRateDto) => dto.isDefault !== undefined)
  @IsBoolean()
  isDefault?: boolean;
}
