import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum EnvironmentFileAccess {
  READ_ONLY = 'read-only',
  READ_WRITE = 'read-write',
}

export enum EnvironmentInvalidItemKind {
  PLUGIN = 'plugin',
  SKILL = 'skill',
}

export class EnvironmentCapabilitiesDto {
  @ApiProperty({
    enum: EnvironmentFileAccess,
    enumName: 'EnvironmentFileAccess',
  })
  files: EnvironmentFileAccess;

  @ApiProperty({ description: 'Whether commands can be run' })
  shell: boolean;
}

export class EnvironmentToolDto {
  @ApiProperty()
  name: string;

  @ApiPropertyOptional()
  title?: string;

  @ApiPropertyOptional()
  description?: string;
}

export class EnvironmentSkillDto {
  @ApiProperty()
  name: string;

  @ApiProperty()
  description: string;
}

export class EnvironmentInvalidItemDto {
  @ApiProperty({
    enum: EnvironmentInvalidItemKind,
    enumName: 'EnvironmentInvalidItemKind',
  })
  kind: EnvironmentInvalidItemKind;

  @ApiPropertyOptional()
  name?: string;

  @ApiProperty()
  path: string;

  @ApiProperty({ description: 'Why the environment skipped it' })
  reason: string;
}

export class EnvironmentWarningDto {
  @ApiPropertyOptional({ description: 'Plugin the warning is about' })
  name?: string;

  @ApiProperty()
  path: string;

  @ApiProperty()
  message: string;
}

/** What the environment reported about itself when it last connected. */
export class EnvironmentManifestDto {
  @ApiProperty({ type: EnvironmentCapabilitiesDto })
  capabilities: EnvironmentCapabilitiesDto;

  @ApiProperty({ type: [EnvironmentToolDto] })
  tools: EnvironmentToolDto[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'AGENTS.md of the working directory; null when it has none',
  })
  instructions: string | null;

  @ApiProperty({ type: [EnvironmentSkillDto] })
  skills: EnvironmentSkillDto[];

  @ApiProperty({
    type: [EnvironmentInvalidItemDto],
    description: 'Plugins and skills the environment skipped, with the reason',
  })
  invalidItems: EnvironmentInvalidItemDto[];

  @ApiProperty({
    type: [EnvironmentWarningDto],
    description:
      'Parts the environment loaded only in part, such as plugin hooks it ignores',
  })
  warnings: EnvironmentWarningDto[];
}
