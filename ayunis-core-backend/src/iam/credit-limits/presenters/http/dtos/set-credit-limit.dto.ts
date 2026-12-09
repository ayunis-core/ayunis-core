import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, Max, Min } from 'class-validator';
import { MAX_MONTHLY_CREDITS } from 'src/iam/credit-limits/domain/credit-limit.entity';

export class SetCreditLimitDto {
  @ApiProperty({
    description:
      'The monthly credit allowance. 0 freezes the target entirely; ' +
      'remove the limit to make the target unlimited within the org budget.',
    example: 5000,
    minimum: 0,
    maximum: MAX_MONTHLY_CREDITS,
  })
  @IsNumber()
  @Min(0)
  @Max(MAX_MONTHLY_CREDITS)
  monthlyCredits: number;
}
