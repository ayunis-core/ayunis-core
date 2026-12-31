import { MessageContent } from 'src/domain/messages/domain/message-content.entity';
import { MessageContentType } from 'src/domain/messages/domain/value-objects/message-content-type.object';
import type { ToolCallDecision } from 'src/domain/messages/domain/value-objects/tool-call-decision.object';
import { sanitizeUnicodeEscapes } from 'src/common/util/unicode-sanitizer';

/** Present on a result whose call failed; `code` names why, when known. */
export interface ToolResultFailure {
  code?: string;
}

export class ToolResultMessageContent extends MessageContent {
  constructor(
    toolId: string,
    toolName: string,
    result: string,
    decision?: ToolCallDecision,
    failure?: ToolResultFailure,
  ) {
    super(MessageContentType.TOOL_RESULT);
    this.toolId = toolId;
    this.toolName = toolName;
    // Sanitize result to handle invalid Unicode escape sequences
    this.result = sanitizeUnicodeEscapes(result);
    this.decision = decision;
    this.isError = failure !== undefined;
    this.errorCode = failure?.code;
  }

  public toolId: string;
  public toolName: string;
  public result: string;
  /** Set when this result answers a call that required confirmation. */
  public decision?: ToolCallDecision;
  /** False for results stored before failures were recorded, even failed ones. */
  public isError: boolean;
  public errorCode?: string;

  /** `decision` is the user's, if the call was held for confirmation. */
  recordOutcome(
    decision: ToolCallDecision | undefined,
    succeeded: boolean,
  ): void {
    this.decision = decision;
    this.isError ||= !succeeded;
  }
}
