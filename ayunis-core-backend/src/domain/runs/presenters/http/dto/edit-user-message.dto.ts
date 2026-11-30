import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class EditUserMessageDto {
  @ApiProperty({
    description:
      'The new text of the prompt; skill instructions and images of the message stay',
    example: 'Wann tagt der Hauptausschuss im Dezember?',
  })
  @IsString()
  @IsNotEmpty()
  text: string;
}
