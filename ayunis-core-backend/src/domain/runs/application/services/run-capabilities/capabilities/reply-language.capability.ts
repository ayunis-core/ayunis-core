import type { Hook } from '@ayunis/agent-runtime';
import { Injectable } from '@nestjs/common';
import { francAll } from 'franc-all';
import { TextMessageContent } from 'src/domain/messages/domain/message-contents/text-message-content.entity';
import { UserMessage } from 'src/domain/messages/domain/messages/user-message.entity';
import type { RunCapabilityContext } from 'src/domain/runs/application/models/run-capabilities/run-capability-context.model';
import {
  PromptSlot,
  type CapabilityContribution,
  type RunCapability,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';
import type { Thread } from 'src/domain/threads/domain/thread.entity';

const REPLY_LANGUAGE_GUIDANCE =
  'Use the language of the latest user request in progress updates and in the final reply after tool calls. Follow explicit reply-language instructions. For brief or ambiguous requests, infer the language from earlier user messages. The language of Office, saved instructions, source content or tool results does not by itself set the reply language.';

// Include common alternatives so their text isn't forced into English or German.
const LANGUAGES = ['eng', 'deu', 'fra', 'ita', 'nld', 'pol', 'por', 'spa'];
const MIN_TEXT_LENGTH = 15;
const CLOSE_RUNNER_UP_SCORE = 0.9;

@Injectable()
export class ReplyLanguageCapability implements RunCapability {
  readonly id = 'reply_language';
  readonly description = 'The language to reply in.';

  contribute({ thread }: RunCapabilityContext): CapabilityContribution {
    return {
      sections: [
        { slot: PromptSlot.RUN_NOTES, content: REPLY_LANGUAGE_GUIDANCE },
      ],
      hooks: [() => createReplyLanguageHook(thread)],
    };
  }
}

function createReplyLanguageHook(thread: Thread): Hook {
  let hint: string | undefined;
  return {
    name: 'ayunis-reply-language',
    inheritToChildRuns: false,
    beforeModelCall: (context) => {
      // The current user message joins the thread after profile assembly.
      hint ??= detectReplyLanguageHint(thread);
      if (hint) context.addInstructions(hint);
    },
  };
}

function detectReplyLanguageHint(thread: Thread): string {
  const latest = thread.messages.findLast(
    (message) => message instanceof UserMessage,
  );
  const text = latest?.content
    .filter(
      (part): part is TextMessageContent =>
        part instanceof TextMessageContent &&
        !part.isSkillInstruction &&
        !part.isNudge,
    )
    .map((part) => part.text)
    .join(' ')
    .trim();
  if (!text) return '';

  const matches = francAll(text, {
    only: LANGUAGES,
    minLength: MIN_TEXT_LENGTH,
  });
  if ((matches.at(1)?.[1] ?? 0) >= CLOSE_RUNNER_UP_SCORE) return '';
  const code = matches[0][0];
  if (code !== 'eng' && code !== 'deu') return '';

  const language = code === 'eng' ? 'English' : 'German';
  return `The latest user request appears to be written in ${language}. Use ${language} for progress updates and the final reply unless an explicit instruction sets a different reply language.`;
}
