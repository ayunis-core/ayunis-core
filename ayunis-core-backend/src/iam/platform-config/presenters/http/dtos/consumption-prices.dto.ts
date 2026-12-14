import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, Min, ValidateIf } from 'class-validator';

const isSet = (_: object, value: unknown) => value !== null;

// Decorators register bottom-up; IsNumber goes last so a non-numeric value
// reports `isNumber` as its first constraint, which the UI displays.

export class ConsumptionPricesDto {
  @ApiProperty({
    description:
      'EUR per audio minute of transcription. null means no price: transcription is not charged. 0 is free.',
    example: 0.006,
    type: Number,
    nullable: true,
    minimum: 0,
  })
  @ValidateIf(isSet)
  @Min(0)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  transcriptionEurPerMinute: number | null;

  @ApiProperty({
    description:
      'EUR per OCR page. null means no price: OCR is not charged. 0 is free.',
    example: 0.001,
    type: Number,
    nullable: true,
    minimum: 0,
  })
  @ValidateIf(isSet)
  @Min(0)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  ocrEurPerPage: number | null;
}
