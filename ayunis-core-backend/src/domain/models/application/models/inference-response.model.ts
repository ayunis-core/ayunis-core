import type {
  FinishReason,
  TextContent,
  ThinkingContent,
  ToolUseContent,
} from '@ayunis/inference';

export class InferenceResponse {
  constructor(
    public content: Array<TextContent | ToolUseContent | ThinkingContent>,
    public meta: {
      inputTokens?: number;
      outputTokens?: number;
      totalTokens?: number;
    },
    public finishReason?: FinishReason,
  ) {}
}
