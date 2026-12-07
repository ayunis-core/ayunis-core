import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class CompleteOrgSetupDto {
  @ApiProperty({
    description:
      "The admin's memory answer, applied as memory and past-chat access to every language model of the organization",
    example: true,
  })
  @IsBoolean()
  memoryEnabled: boolean;
}
