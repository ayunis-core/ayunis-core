import { ApiPropertyOptional } from '@nestjs/swagger';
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

export class UpdateCreditRateDto {
  @ApiPropertyOptional({
    description:
      'New unique name. Surrounding whitespace is removed. Omit to keep the current name.',
    example: 'Municipal discount',
    maxLength: CREDIT_RATE_NAME_MAX_LENGTH,
  })
  // ValidateIf instead of IsOptional so an explicit null is rejected.
  @ValidateIf((dto: UpdateCreditRateDto) => dto.name !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(CREDIT_RATE_NAME_MAX_LENGTH)
  name?: string;

  @ApiPropertyOptional({
    description: `New credits per euro of cost. Must be above 0, with at most ${CREDITS_PER_EURO_DECIMAL_PLACES} decimal places. Omit to keep the current value.`,
    example: 1000,
    maximum: MAX_CREDITS_PER_EURO,
  })
  @ValidateIf((dto: UpdateCreditRateDto) => dto.creditsPerEuro !== undefined)
  @IsNumber({ maxDecimalPlaces: CREDITS_PER_EURO_DECIMAL_PLACES })
  @IsPositive()
  @Max(MAX_CREDITS_PER_EURO)
  creditsPerEuro?: number;

  @ApiPropertyOptional({
    description:
      'true makes this the default credit rate, which new organizations get, and removes the mark from the previous default; false removes the mark, leaving no default. Organizations that already exist keep their credit rate. Omit to keep the current mark.',
    example: true,
  })
  @ValidateIf((dto: UpdateCreditRateDto) => dto.isDefault !== undefined)
  @IsBoolean()
  isDefault?: boolean;
}
