import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsInt, Min, ValidateIf } from 'class-validator';

// Omitted fields stay unchanged; an explicit null is rejected rather than
// skipped like @IsOptional() would.
const isPresent = (_dto: UpdateTrialRequestDto, value: unknown) =>
  value !== undefined;

export class UpdateTrialRequestDto {
  @ApiProperty({
    description: 'New one-time credit allowance of the trial',
    example: 20000000,
    minimum: 0,
    required: false,
  })
  @ValidateIf(isPresent)
  @IsInt()
  @Min(0)
  creditAllowance?: number;

  @ApiProperty({
    description:
      'Restart counting credits used at zero from now. Recorded usage is not changed.',
    example: false,
    required: false,
  })
  @ValidateIf(isPresent)
  @IsBoolean()
  resetUsage?: boolean;
}
