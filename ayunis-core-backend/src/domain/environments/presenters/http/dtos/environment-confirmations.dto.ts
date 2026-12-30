import { MANIFEST_LIMITS } from '@ayunis/environment-protocol';
import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsBoolean, Matches } from 'class-validator';

/** MCP tool names, as `toolNameSchema` of the protocol checks them. */
const TOOL_NAME = /^[A-Za-z0-9_.-]{1,128}$/;

export class EnvironmentConfirmationsDto {
  @ApiProperty({
    description: 'Every file change (write, edit) waits for confirmation.',
  })
  @IsBoolean()
  fileChanges: boolean;

  @ApiProperty({
    description: 'Every command (bash) waits for confirmation.',
  })
  @IsBoolean()
  commands: boolean;

  @ApiProperty({
    description:
      'Names of further tools, such as those of plugins, whose every call waits for confirmation. Names the environment no longer offers are kept.',
    type: [String],
  })
  @IsArray()
  @ArrayMaxSize(MANIFEST_LIMITS.maxTools)
  @Matches(TOOL_NAME, { each: true })
  pluginTools: string[];
}
