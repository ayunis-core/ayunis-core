import { ApiProperty } from '@nestjs/swagger';

export class UsageStatsResponseDto {
  @ApiProperty({
    description: 'Total credits consumed in the specified period',
    example: 1250.5,
  })
  totalCredits: number;

  @ApiProperty({
    description: 'Total number of API requests made in the specified period',
    example: 3450,
  })
  totalRequests: number;

  @ApiProperty({
    description:
      'Number of users who made requests within the active user threshold (last 30 days)',
    example: 42,
  })
  activeUsers: number;

  @ApiProperty({
    description:
      'Total number of unique users who made requests in the specified period',
    example: 67,
  })
  totalUsers: number;
}
