import type { UUID } from 'crypto';
import { AssistantMessage } from 'src/domain/messages/domain/messages/assistant-message.entity';
import { ToolUseMessageContent } from 'src/domain/messages/domain/message-contents/tool-use.message-content.entity';
import { RunInvalidInputError } from 'src/domain/runs/application/runs.errors';
import { RunToolDecisionsInput } from 'src/domain/runs/domain/run-input.entity';
import { aThread } from 'src/domain/runs/testing/run-capability.fixture';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { ToolCallConfirmationService } from './tool-call-confirmation.service';

const THREAD_ID = '33333333-3333-4333-8333-333333333333' as UUID;

function threadAwaiting(name: string) {
  return aThread({
    id: THREAD_ID,
    messages: [
      new AssistantMessage({
        threadId: THREAD_ID,
        content: [
          new ToolUseMessageContent(
            'call-1',
            name,
            { name: 'Ratsprotokolle' },
            null,
            undefined,
            undefined,
            true,
          ),
        ],
      }),
    ],
  });
}

const decide = (alwaysAllow: boolean) =>
  new RunToolDecisionsInput([
    { toolCallId: 'call-1', approved: true, alwaysAllow },
  ]);

describe('ToolCallConfirmationService', () => {
  const service = new ToolCallConfirmationService({} as never);

  it('refuses "always allow" for request_environment, so every chat asks again', () => {
    expect(() =>
      service.validateInput(
        threadAwaiting(ToolType.REQUEST_ENVIRONMENT),
        decide(true),
      ),
    ).toThrow(RunInvalidInputError);
  });

  it('refuses "always allow" for a tool of a remote environment, so its admins\' confirmation setting holds', () => {
    expect(() =>
      service.validateInput(threadAwaiting('environment__bash'), decide(true)),
    ).toThrow(RunInvalidInputError);
  });

  it('accepts confirming request_environment once', () => {
    expect(() =>
      service.validateInput(
        threadAwaiting(ToolType.REQUEST_ENVIRONMENT),
        decide(false),
      ),
    ).not.toThrow();
  });
});
