import { USER_SYSTEM_PROMPT_MAX_LENGTH } from 'src/domain/chat-settings/domain/user-system-prompt.constants';
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class UpsertUserSystemPromptDto {
  @ApiProperty({
    description: 'The custom system prompt for the user',
    example:
      'Always respond in bullet points. I work in the finance department.',
    maxLength: USER_SYSTEM_PROMPT_MAX_LENGTH,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(USER_SYSTEM_PROMPT_MAX_LENGTH)
  systemPrompt: string;
}
