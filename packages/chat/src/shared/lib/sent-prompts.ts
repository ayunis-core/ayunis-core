import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import { resolvePiiTokens } from '#/shared/ui/markdown/index.ts';

type Message = GetThreadResponseDto['messages'][number];

interface PiiMask {
  token: string;
  value: string;
}

export function resolvedPromptText(
  message: Message,
  masks: ReadonlyMap<string, { value: string }>,
): string {
  const prompt = message.content
    .flatMap((content) =>
      'text' in content && !content.isSkillInstruction && !content.isNudge
        ? [content.text]
        : [],
    )
    .join('\n\n');
  return resolvePiiTokens(prompt, masks);
}

export function sentPrompts(
  messages: readonly Message[],
  piiMasks: readonly PiiMask[],
  pendingPrompt: string | null = null,
): string[] {
  const masks = new Map(piiMasks.map((mask) => [mask.token, mask]));
  const prompts = messages.flatMap((message) => {
    if (message.role !== 'user') return [];
    const prompt = resolvedPromptText(message, masks);
    return prompt.trim() ? [prompt] : [];
  });
  // The thread already shows a just-sent prompt before the server echoes it.
  const pending = resolvePiiTokens(pendingPrompt ?? '', masks);
  if (pending.trim() && prompts.at(-1) !== pending) prompts.push(pending);
  return prompts;
}
