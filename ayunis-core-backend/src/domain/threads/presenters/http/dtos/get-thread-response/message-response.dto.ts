import {
  ApiProperty,
  ApiPropertyOptional,
  getSchemaPath,
} from '@nestjs/swagger';
import { MessageRole } from 'src/domain/messages/domain/value-objects/message-role.object';
import { MessageContentType } from 'src/domain/messages/domain/value-objects/message-content-type.object';
import { ToolCallDecision } from 'src/domain/messages/domain/value-objects/tool-call-decision.object';

export class MessageContentResponseDto {
  @ApiProperty({
    description: 'Type of the message content',
    example: MessageContentType.TEXT,
    enum: MessageContentType,
  })
  type: MessageContentType;
}

export class TextMessageContentResponseDto extends MessageContentResponseDto {
  @ApiProperty({
    description: 'The text content of the message',
    example: 'Hello, how can I help you today?',
  })
  text: string;

  @ApiProperty({
    description: 'Whether this text content contains skill instructions',
    example: false,
    required: false,
  })
  isSkillInstruction?: boolean;

  @ApiProperty({
    description:
      'Whether the system sent this text to an unattended routine run that replied with plain text, rather than the user',
    example: false,
    required: false,
  })
  isNudge?: boolean;
}

export class ToolUseIntegrationDto {
  @ApiProperty({
    description: 'Integration ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id: string;

  @ApiProperty({ description: 'Integration name', example: 'Weather Service' })
  name: string;

  @ApiPropertyOptional({
    description: 'Integration logo URL',
    example: 'https://marketplace.ayunis.com/logos/weather.png',
    type: 'string',
    nullable: true,
  })
  logoUrl: string | null;
}

export class ToolUseStreamDto {
  @ApiProperty({
    description: 'Transient lifecycle state of a streamed tool call',
    enum: ['streaming', 'invalid'],
    example: 'streaming',
  })
  status: 'streaming' | 'invalid';

  @ApiProperty({
    description: 'Accumulated raw JSON arguments received from the model',
    example: '{"location":"New York"}',
  })
  argumentsJson: string;
}

export class ToolUseMessageContentResponseDto extends MessageContentResponseDto {
  @ApiProperty({
    description: 'Unique identifier for the tool call',
    example: 'call_abc123',
  })
  id: string;

  @ApiProperty({
    description: 'Name of the tool being used',
    example: 'get_weather',
  })
  name: string;

  @ApiProperty({
    description: 'Parameters passed to the tool',
    example: { location: 'New York', unit: 'celsius' },
  })
  params: Record<string, unknown>;

  @ApiPropertyOptional({
    description:
      'Integration metadata if this tool belongs to a marketplace integration',
    type: ToolUseIntegrationDto,
  })
  integration?: ToolUseIntegrationDto;

  @ApiPropertyOptional({
    description:
      'Presentation-only stream state; absent from finalized valid tool calls',
    type: ToolUseStreamDto,
  })
  stream?: ToolUseStreamDto;

  @ApiPropertyOptional({
    description:
      "Whether the call was held for the user's confirmation instead of running. It awaits confirmation while no tool result answers it.",
    example: true,
  })
  requiresConfirmation?: boolean;
}

export class ToolResultMessageContentResponseDto extends MessageContentResponseDto {
  @ApiProperty({
    description: 'Identifier of the tool call this result belongs to',
    example: 'call_abc123',
  })
  toolId: string;

  @ApiProperty({
    description: 'Name of the tool that generated this result',
    example: 'get_weather',
  })
  toolName: string;

  @ApiProperty({
    description: 'The result returned by the tool',
    example:
      'The current temperature in New York is 22°C with partly cloudy skies.',
  })
  result: string;

  @ApiPropertyOptional({
    description:
      "The user's decision when this result answers a call that required confirmation",
    enum: ToolCallDecision,
    enumName: 'ToolCallDecision',
    example: ToolCallDecision.CONFIRMED,
  })
  decision?: ToolCallDecision;

  @ApiProperty({
    description:
      'Whether the tool call failed. Always false on results stored before failures were recorded.',
    example: false,
  })
  isError: boolean;

  @ApiPropertyOptional({
    description:
      'Error code naming why the tool call failed, when known (e.g. FAIR_USE_LIMIT_REACHED, IMAGE_CONTENT_POLICY_VIOLATION, CREDIT_BUDGET_EXCEEDED; older stored results may carry QUOTA_EXCEEDED)',
    example: 'FAIR_USE_LIMIT_REACHED',
  })
  errorCode?: string;
}

export class ThinkingMessageContentResponseDto extends MessageContentResponseDto {
  @ApiProperty({
    description: 'The thinking content of the message',
    example: 'I am thinking about the best way to help you.',
  })
  thinking: string;
}

export class ImageMessageContentResponseDto extends MessageContentResponseDto {
  @ApiProperty({
    description:
      'Zero-based index of the image within the message; download via GET /threads/:threadId/messages/:messageId/images/:index',
    example: 0,
  })
  index: number;

  @ApiProperty({
    description: 'Optional alternative text for the image',
    example: 'Screenshot of the reported issue',
    required: false,
  })
  altText?: string;
}

// Base message response class
abstract class BaseMessageResponseDto {
  @ApiProperty({
    description: 'Unique identifier for the message',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Thread ID this message belongs to',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  threadId: string;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2024-01-01T12:00:00.000Z',
  })
  createdAt: string;
}

// Role-specific message DTOs
export class UserMessageResponseDto extends BaseMessageResponseDto {
  @ApiProperty({
    description: 'Role of the message sender',
    example: MessageRole.USER,
    enum: [MessageRole.USER],
  })
  declare role: MessageRole.USER;

  @ApiProperty({
    description:
      'Array of content items for user messages (text and/or images)',
    type: 'array',
    items: {
      oneOf: [
        { $ref: getSchemaPath(TextMessageContentResponseDto) },
        { $ref: getSchemaPath(ImageMessageContentResponseDto) },
      ],
    },
  })
  content: Array<
    TextMessageContentResponseDto | ImageMessageContentResponseDto
  >;
}

export class SystemMessageResponseDto extends BaseMessageResponseDto {
  @ApiProperty({
    description: 'Role of the message sender',
    example: MessageRole.SYSTEM,
    enum: [MessageRole.SYSTEM],
  })
  declare role: MessageRole.SYSTEM;

  @ApiProperty({
    description: 'Array of text content items for system messages',
    type: 'array',
    items: {
      $ref: getSchemaPath(TextMessageContentResponseDto),
    },
  })
  content: TextMessageContentResponseDto[];
}

export class AssistantMessageResponseDto extends BaseMessageResponseDto {
  @ApiProperty({
    description: 'Role of the message sender',
    example: MessageRole.ASSISTANT,
    enum: [MessageRole.ASSISTANT],
  })
  declare role: MessageRole.ASSISTANT;

  @ApiProperty({
    description:
      'Array of content items for assistant messages (text or tool use)',
    type: 'array',
    items: {
      oneOf: [
        { $ref: getSchemaPath(TextMessageContentResponseDto) },
        { $ref: getSchemaPath(ToolUseMessageContentResponseDto) },
        { $ref: getSchemaPath(ThinkingMessageContentResponseDto) },
      ],
    },
  })
  content: Array<
    | TextMessageContentResponseDto
    | ToolUseMessageContentResponseDto
    | ThinkingMessageContentResponseDto
  >;
}

export class ToolResultMessageResponseDto extends BaseMessageResponseDto {
  @ApiProperty({
    description: 'Role of the message sender',
    example: MessageRole.TOOL,
    enum: [MessageRole.TOOL],
  })
  declare role: MessageRole.TOOL;

  @ApiProperty({
    description: 'Array of tool result content items for tool messages',
    type: 'array',
    items: {
      $ref: getSchemaPath(ToolResultMessageContentResponseDto),
    },
  })
  content: ToolResultMessageContentResponseDto[];
}

// Union type for all message responses
export type MessageResponseDto =
  | UserMessageResponseDto
  | SystemMessageResponseDto
  | AssistantMessageResponseDto
  | ToolResultMessageResponseDto;
