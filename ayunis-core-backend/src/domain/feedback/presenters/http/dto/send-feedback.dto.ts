import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { FeedbackArea } from 'src/domain/feedback/domain/feedback-area.enum';

export class SendFeedbackDto {
  @ApiProperty({ maxLength: 5000 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(5000)
  message: string;

  @ApiPropertyOptional({
    enum: FeedbackArea,
    enumName: 'FeedbackArea',
    isArray: true,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ArrayUnique()
  @IsEnum(FeedbackArea, { each: true })
  areas?: FeedbackArea[];
}
