import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNumber,
  IsObject,
  IsPositive,
  ValidateNested,
} from 'class-validator';

// Decorators register bottom-up; the type check goes last so a non-numeric
// value reports it as its first constraint, which the UI displays.

export class FairUseWindowDto {
  @ApiProperty({
    description: 'Length of the sliding window in milliseconds.',
    example: 18_000_000,
    type: Number,
    minimum: 1,
  })
  @IsPositive()
  @IsInt()
  lengthMs: number;

  @ApiProperty({
    description:
      "Provider cost in EUR a user's usage may reach within the window.",
    example: 8,
    type: Number,
    exclusiveMinimum: true,
    minimum: 0,
  })
  @IsPositive()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  amountEur: number;
}

export class FairUseWindowsDto {
  @ApiProperty({
    description: 'Short window that catches bursts. Defaults to 5 h / €8.',
    type: FairUseWindowDto,
  })
  @ValidateNested()
  @Type(() => FairUseWindowDto)
  @IsObject()
  short: FairUseWindowDto;

  @ApiProperty({
    description:
      'Long window that bounds the cost per seat. Defaults to 7 d / €25.',
    type: FairUseWindowDto,
  })
  @ValidateNested()
  @Type(() => FairUseWindowDto)
  @IsObject()
  long: FairUseWindowDto;
}
