import { Injectable, Logger } from '@nestjs/common';
import {
  type CallToolResult,
  ProtocolError,
  SdkError,
  SdkErrorCode,
} from '@modelcontextprotocol/client';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  EnvironmentConnectionLostError,
  EnvironmentNotAccessibleError,
  EnvironmentOfflineError,
  EnvironmentToolCancelledError,
  EnvironmentToolFailedError,
  EnvironmentToolTimeoutError,
  UnexpectedEnvironmentError,
} from 'src/domain/environments/application/environments.errors';
import { AccessibleEnvironmentsService } from 'src/domain/environments/application/services/accessible-environments.service';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { CallEnvironmentToolCommand } from './call-environment-tool.command';
import type { CallEnvironmentToolResult } from './call-environment-tool.result';

/**
 * A call may run as long as the runner keeps reporting progress (its `bash`
 * does every second), so the host's command limit stays the real limit; the
 * ceiling only ends calls that keep reporting progress forever.
 */
export const ENVIRONMENT_TOOL_INACTIVITY_TIMEOUT_MS = 60_000;
export const ENVIRONMENT_TOOL_MAX_DURATION_MS = 60 * 60 * 1000;

const CONNECTION_LOST_CODES: ReadonlySet<unknown> = new Set([
  SdkErrorCode.ConnectionClosed,
  SdkErrorCode.NotConnected,
  SdkErrorCode.SendFailed,
]);

/**
 * Calls a tool of an environment the signed-in user may use. Access is
 * checked again on every call, because it may have been lost since the run
 * offered the tool, and a deleted organization's runner session lingers in
 * the registry until its next request.
 */
@Injectable()
export class CallEnvironmentToolUseCase {
  private readonly logger = new Logger(CallEnvironmentToolUseCase.name);

  constructor(
    private readonly accessibleEnvironments: AccessibleEnvironmentsService,
    private readonly links: EnvironmentLinksRegistry,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError)
  async execute(
    command: CallEnvironmentToolCommand,
  ): Promise<CallEnvironmentToolResult> {
    const { environmentId, toolName, args, signal } = command;
    this.logger.log({ environmentId, toolName }, 'Calling an environment tool');
    const environment = await this.accessibleEnvironments.find(environmentId);
    if (!environment) throw new EnvironmentNotAccessibleError(environmentId);
    const client = this.links.client(environmentId);
    if (!client) throw new EnvironmentOfflineError(environmentId);
    try {
      const result = await client.callTool(
        { name: toolName, arguments: args },
        {
          signal,
          timeout: ENVIRONMENT_TOOL_INACTIVITY_TIMEOUT_MS,
          resetTimeoutOnProgress: true,
          maxTotalTimeout: ENVIRONMENT_TOOL_MAX_DURATION_MS,
          // Without a progress handler the request carries no progress
          // token, so the runner would report none and long calls would
          // time out after the inactivity timeout.
          onprogress: () => undefined,
        },
      );
      return { isError: result.isError === true, text: resultText(result) };
    } catch (error) {
      throw toCallError(error, command);
    }
  }
}

function toCallError(
  error: unknown,
  { environmentId, signal }: CallEnvironmentToolCommand,
): unknown {
  if (signal?.aborted) return new EnvironmentToolCancelledError(environmentId);
  if (error instanceof SdkError) {
    if (error.code === SdkErrorCode.RequestTimeout) {
      return new EnvironmentToolTimeoutError(environmentId);
    }
    if (CONNECTION_LOST_CODES.has(error.code)) {
      return new EnvironmentConnectionLostError(environmentId);
    }
  }
  if (error instanceof ProtocolError) {
    return new EnvironmentToolFailedError(environmentId, error.message);
  }
  return error;
}

function resultText({ content }: CallToolResult): string {
  return content
    .map((block) =>
      block.type === 'text' ? block.text : JSON.stringify(block),
    )
    .join('\n');
}
