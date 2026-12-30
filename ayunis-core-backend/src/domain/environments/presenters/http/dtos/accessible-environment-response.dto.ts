import { ApiProperty } from '@nestjs/swagger';

export class EnvironmentOffersDto {
  @ApiProperty()
  readFiles: boolean;

  @ApiProperty()
  changeFiles: boolean;

  @ApiProperty()
  runCommands: boolean;

  @ApiProperty({
    description: 'Tools beyond reading, changing files and running commands',
  })
  useTools: boolean;
}

/** An environment the signed-in user may use in a chat. */
export class AccessibleEnvironmentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ description: 'Its runner is connected now' })
  online: boolean;

  @ApiProperty({
    type: EnvironmentOffersDto,
    description: 'What it offered when its runner last connected',
  })
  offers: EnvironmentOffersDto;
}
