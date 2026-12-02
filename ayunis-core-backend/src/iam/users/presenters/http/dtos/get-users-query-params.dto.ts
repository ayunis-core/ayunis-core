import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { trimToUndefined } from 'src/common/util/trim-to-undefined';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class GetUsersQueryParamsDto {
  @ApiPropertyOptional({
    description: 'Search users by name or email',
    example: 'john',
  })
  @IsOptional()
  @Transform(trimToUndefined)
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Maximum number of users to return',
    example: 25,
    default: 25,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Number of users to skip',
    example: 0,
    default: 0,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  offset?: number;
}
