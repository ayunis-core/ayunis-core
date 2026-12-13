import { TextMessageContent } from 'src/domain/messages/domain/message-contents/text-message-content.entity';
import { ToolResultMessageContent } from 'src/domain/messages/domain/message-contents/tool-result.message-content.entity';
import { ToolResultMessage } from 'src/domain/messages/domain/messages/tool-result-message.entity';
import { UserMessage } from 'src/domain/messages/domain/messages/user-message.entity';
import { PromptSlot } from 'src/domain/runs/application/models/run-capabilities/run-capability.model';
import {
  aCapabilityContext,
  aThread,
  sectionsIn,
} from 'src/domain/runs/testing/run-capability.fixture';
import { callContext } from 'src/domain/runs/testing/runtime-hook-context.fixture';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import { ReplyLanguageCapability } from './reply-language.capability';

const capability = new ReplyLanguageCapability();
const english = 'What is this email about?';
const german = 'Worum geht es in dieser Datei?';

function userMessage(thread: Thread, text: string) {
  return new UserMessage({
    threadId: thread.id,
    content: [new TextMessageContent(text)],
  });
}

function modelHook(thread: Thread) {
  const { hooks } = capability.contribute(aCapabilityContext({ thread }));
  return hooks?.[0]({
    refresh: () => Promise.resolve(),
    capabilityCatalog: () => [],
  });
}

describe('ReplyLanguageCapability', () => {
  it('uses the newly added request before the first provider call and on later calls', async () => {
    const thread = aThread();
    thread.messages.push(userMessage(thread, german));
    const hook = modelHook(thread);
    thread.messages.push(userMessage(thread, english));

    const first = callContext();
    await hook?.beforeModelCall?.(first);
    const later = callContext({ turn: 2 });
    await hook?.beforeModelCall?.(later);

    expect(first.addInstructions).toHaveBeenCalledWith(
      expect.stringContaining(
        'Use English for progress updates and the final reply',
      ),
    );
    expect(later.addInstructions).toHaveBeenCalledWith(
      jest.mocked(first.addInstructions).mock.calls[0][0],
    );
  });

  it('preserves the latest user language when resuming from a foreign-language tool result', async () => {
    const thread = aThread();
    thread.messages.push(
      userMessage(thread, german),
      new ToolResultMessage({
        threadId: thread.id,
        content: [
          new ToolResultMessageContent(
            'tool-call-1',
            'excel__read_range',
            'Department budgets for the current year',
          ),
        ],
      }),
    );
    const call = callContext();
    await modelHook(thread)?.beforeModelCall?.(call);

    expect(call.addInstructions).toHaveBeenCalledWith(
      expect.stringContaining(
        'Use German for progress updates and the final reply',
      ),
    );
  });

  it.each(['', 'Antworte Tom', 'Pouvez-vous résumer le courrier ouvert ?'])(
    'defers to the model for unclear or unsupported input %j',
    async (text) => {
      const thread = aThread();
      thread.messages.push(
        userMessage(thread, english),
        userMessage(thread, text),
      );
      const call = callContext();
      await modelHook(thread)?.beforeModelCall?.(call);

      expect(call.addInstructions).not.toHaveBeenCalled();
      expect(
        sectionsIn(
          capability.contribute(aCapabilityContext()),
          PromptSlot.RUN_NOTES,
        ),
      ).toEqual([
        expect.stringContaining('Follow explicit reply-language instructions.'),
      ]);
    },
  );
});
