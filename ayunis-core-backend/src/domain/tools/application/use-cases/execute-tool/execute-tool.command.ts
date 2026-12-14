import type { Tool } from 'src/domain/tools/domain/tool.entity';
import type { ToolExecutionContext } from 'src/domain/tools/application/ports/execution.handler.port';

export class ExecuteToolCommand {
  constructor(
    public readonly tool: Tool,
    public readonly input: Record<string, unknown>,
    public readonly context: ToolExecutionContext,
  ) {}
}
