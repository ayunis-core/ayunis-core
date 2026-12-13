import type { Message } from '@ayunis/inference';
import type { Model } from 'src/domain/models/domain/model.entity';
import type { ModelToolChoice } from 'src/domain/models/domain/value-objects/model-tool-choice.enum';
import type { ToolSchema } from 'src/domain/models/domain/value-objects/tool-schema';
import type { InferenceCallTerminalHandler } from 'src/domain/models/application/models/inference-call-terminal.model';

export class StreamInferenceInput {
  public readonly model: Model;
  public readonly messages: Message[];
  public readonly systemPrompt: string;
  public readonly tools: ToolSchema[];
  public readonly toolChoice?: ModelToolChoice;
  public readonly onCallTerminal?: InferenceCallTerminalHandler;

  constructor(params: {
    model: Model;
    messages: Message[];
    systemPrompt: string;
    tools?: ToolSchema[];
    toolChoice?: ModelToolChoice;
    onCallTerminal?: InferenceCallTerminalHandler;
  }) {
    this.model = params.model;
    this.messages = params.messages;
    this.systemPrompt = params.systemPrompt;
    this.tools = params.tools ?? [];
    // only set toolChoice if tools are provided
    this.toolChoice =
      params.tools && params.tools.length > 0 ? params.toolChoice : undefined;
    this.onCallTerminal = params.onCallTerminal;
  }
}
