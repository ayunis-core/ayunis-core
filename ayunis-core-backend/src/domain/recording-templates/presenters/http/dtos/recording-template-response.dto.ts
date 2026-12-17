import { ApiProperty } from '@nestjs/swagger';
import type { UUID } from 'crypto';

export enum RecordingTemplateResponseOwnerType {
  BUILT_IN = 'builtIn',
  PERSONAL = 'personal',
  WORKSPACE = 'workspace',
  TEAM = 'team',
  ORG = 'org',
}

export class RecordingTemplateResponseDto {
  @ApiProperty({
    type: 'string',
    format: 'uuid',
    description:
      'The built-in template has the reserved id 00000000-0000-0000-0000-000000000000',
  })
  id: UUID;

  @ApiProperty({
    enum: RecordingTemplateResponseOwnerType,
    enumName: 'RecordingTemplateResponseOwnerType',
    description:
      'builtIn for the read-only template everyone can read, whose name and instructions are English',
  })
  ownerType: RecordingTemplateResponseOwnerType;

  @ApiProperty({
    type: 'string',
    format: 'uuid',
    required: false,
    description: 'The owning workspace of workspace templates',
  })
  workspaceId?: UUID;

  @ApiProperty({
    type: 'string',
    format: 'uuid',
    required: false,
    description: 'The owning team of team templates',
  })
  teamId?: UUID;

  @ApiProperty({ example: 'Ratsprotokoll' })
  name: string;

  @ApiProperty()
  instructions: string;
}

export class RecordingTemplateListResponseDto {
  @ApiProperty({ type: [RecordingTemplateResponseDto] })
  data: RecordingTemplateResponseDto[];
}
