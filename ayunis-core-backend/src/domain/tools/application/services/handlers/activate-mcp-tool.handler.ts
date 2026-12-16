import { Injectable, Logger } from '@nestjs/common';
import { AddMcpIntegrationToThreadCommand } from 'src/domain/threads/application/use-cases/add-mcp-integration-to-thread/add-mcp-integration-to-thread.command';
import { AddMcpIntegrationToThreadUseCase } from 'src/domain/threads/application/use-cases/add-mcp-integration-to-thread/add-mcp-integration-to-thread.use-case';
import { DiscoverMcpCapabilitiesQuery } from 'src/domain/mcp/application/use-cases/discover-mcp-capabilities/discover-mcp-capabilities.query';
import { DiscoverMcpCapabilitiesUseCase } from 'src/domain/mcp/application/use-cases/discover-mcp-capabilities/discover-mcp-capabilities.use-case';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import {
  type ActivatableMcpIntegration,
  ActivateMcpTool,
} from 'src/domain/tools/domain/tools/activate-mcp-tool.entity';

interface IntegrationReport {
  readonly line: string;
  readonly offersTools: boolean;
}

/**
 * Attaches the requested integrations to the thread and reports each one's
 * tools. The run refreshes after the call and reads the integrations from the
 * thread, so they must be attached before the result is returned. Discovery
 * fills the capability cache the refresh then reads; an integration that
 * cannot be reached stays attached, and the refresh warns the user about it.
 */
@Injectable()
export class ActivateMcpToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(ActivateMcpToolHandler.name);

  constructor(
    private readonly addMcpIntegrationToThreadUseCase: AddMcpIntegrationToThreadUseCase,
    private readonly discoverMcpCapabilitiesUseCase: DiscoverMcpCapabilitiesUseCase,
  ) {
    super();
  }

  async execute(params: {
    tool: ActivateMcpTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input, context } = params;
    this.logger.log({ name: tool.name, input }, 'execute');
    const integrations = this.requestedIntegrations(tool, input);
    await this.addMcpIntegrationToThreadUseCase.execute(
      new AddMcpIntegrationToThreadCommand(
        context.threadId,
        integrations.map((integration) => integration.id),
      ),
    );
    const reports = await Promise.all(
      integrations.map((integration) => this.report(integration)),
    );
    const lines = reports.map(({ line }) => line);
    if (reports.some(({ offersTools }) => offersTools)) {
      lines.push(
        'The tools listed above are available now and stay available for the rest of this chat.',
      );
    }
    return lines.join('\n');
  }

  private async report({
    key,
    id,
  }: ActivatableMcpIntegration): Promise<IntegrationReport> {
    try {
      const { tools } = await this.discoverMcpCapabilitiesUseCase.execute(
        new DiscoverMcpCapabilitiesQuery(id),
      );
      const names = tools.map((tool) => tool.name);
      return names.length > 0
        ? {
            line: `- ${key}: activated, tools: ${names.join(', ')}`,
            offersTools: true,
          }
        : {
            line: `- ${key}: activated, it offers no tools`,
            offersTools: false,
          };
    } catch (error) {
      this.logger.warn(
        { integrationId: id, err: error as Error },
        'Activated integration could not be reached',
      );
      return {
        line: `- ${key}: activated, but it could not be reached, so its tools are not available`,
        offersTools: false,
      };
    }
  }

  private requestedIntegrations(
    tool: ActivateMcpTool,
    input: Record<string, unknown>,
  ): ActivatableMcpIntegration[] {
    try {
      return tool.integrationsFor(tool.validateParams(input));
    } catch (error) {
      throw new ToolExecutionFailedError({
        toolName: tool.name,
        message: error instanceof Error ? error.message : 'Invalid parameters',
        exposeToLLM: true,
      });
    }
  }
}
