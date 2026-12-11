export type UserMessageRole = 'user';

export type TextMessageContentType =
  'text' | 'tool_use' | 'tool_result' | 'thinking' | 'image';

export interface TextMessageContent {
  type: TextMessageContentType;
  text: string;
  isSkillInstruction?: boolean;
  isNudge?: boolean;
}

export type ImageMessageContentType =
  'text' | 'tool_use' | 'tool_result' | 'thinking' | 'image';

export interface ImageMessageContent {
  type: ImageMessageContentType;
  index: number;
  altText?: string;
}

export interface UserMessage {
  id: string;
  threadId: string;
  createdAt: string;
  role: UserMessageRole;
  content: (TextMessageContent | ImageMessageContent)[];
}

export type SystemMessageRole = 'system';

export interface SystemMessage {
  id: string;
  threadId: string;
  createdAt: string;
  role: SystemMessageRole;
  content: TextMessageContent[];
}

export type AssistantMessageRole = 'assistant';

export type ToolUseMessageContentType =
  'text' | 'tool_use' | 'tool_result' | 'thinking' | 'image';

export interface ToolUseIntegration {
  id: string;
  name: string;
  logoUrl?: string | null;
}

export type ToolUseStreamStatus = 'streaming' | 'invalid';

export interface ToolUseStream {
  status: ToolUseStreamStatus;
  argumentsJson: string;
}

export type ToolUseMessageContentParams = {
  [key: string]: unknown;
};

export interface ToolUseMessageContent {
  type: ToolUseMessageContentType;
  id: string;
  name: string;
  params: ToolUseMessageContentParams;
  integration?: ToolUseIntegration;
  stream?: ToolUseStream;
  requiresConfirmation?: boolean;
}

export type ThinkingMessageContentType =
  'text' | 'tool_use' | 'tool_result' | 'thinking' | 'image';

export interface ThinkingMessageContent {
  type: ThinkingMessageContentType;
  thinking: string;
}

export interface AssistantMessage {
  id: string;
  threadId: string;
  createdAt: string;
  role: AssistantMessageRole;
  content: (
    TextMessageContent | ToolUseMessageContent | ThinkingMessageContent
  )[];
}

export type ToolResultMessageRole = 'tool';

export type ToolResultMessageContentType =
  'text' | 'tool_use' | 'tool_result' | 'thinking' | 'image';

export type ToolDecision = 'confirmed' | 'rejected';

export interface ToolResultMessageContent {
  type: ToolResultMessageContentType;
  toolId: string;
  toolName: string;
  result: string;
  isError: boolean;
  errorCode?: string;
  decision?: ToolDecision;
}

export interface ToolResultMessage {
  id: string;
  threadId: string;
  createdAt: string;
  role: ToolResultMessageRole;
  content: ToolResultMessageContent[];
}

export type PiiCategory =
  | 'person_name'
  | 'organization'
  | 'location'
  | 'email_address'
  | 'phone_number'
  | 'url_or_ip'
  | 'date_time'
  | 'financial_account'
  | 'government_id'
  | 'nationality_religion_politics'
  | 'other';

export interface PiiMask {
  id: string;
  token: string;
  value: string;
  category: PiiCategory;
  unmasked: boolean;
}

export type RunSessionType = 'session';

export interface RunSession {
  type: RunSessionType;
  success?: boolean;
  streaming?: boolean;
  threadId: string;
  timestamp: string;
}

export type RunMessageType = 'message';

export interface RunMessage {
  type: RunMessageType;
  message: UserMessage | AssistantMessage | ToolResultMessage | SystemMessage;
  threadId: string;
  timestamp: string;
}

export type RunErrorType = 'error';

export type RunErrorDetails = {
  [key: string]: unknown;
};

export interface RunError {
  type: RunErrorType;
  message: string;
  threadId: string;
  timestamp: string;
  code?: string;
  details?: RunErrorDetails;
}

export type RunThreadType = 'thread';

export type RunThreadUpdateType = 'title_updated';

export interface RunThread {
  type: RunThreadType;
  threadId: string;
  updateType: RunThreadUpdateType;
  title: string;
  timestamp: string;
}

export type RunMasksType = 'masks';

export interface RunMasks {
  type: RunMasksType;
  threadId: string;
  masks: PiiMask[];
  timestamp: string;
}

export type RunIntegrationWarningType = 'integration_warning';

export interface RunIntegrationWarning {
  type: RunIntegrationWarningType;
  threadId: string;
  timestamp: string;
  integrationId: string;
  integrationName: string;
}

export interface ToolDecisionInput {
  toolCallId: string;
  approved: boolean;
  alwaysAllow: boolean;
}

export type RunCompactionType = 'compaction';

export type RunCompactionStatus = 'started' | 'ended';

export interface RunCompaction {
  type: RunCompactionType;
  threadId: string;
  status: RunCompactionStatus;
  timestamp: string;
}
