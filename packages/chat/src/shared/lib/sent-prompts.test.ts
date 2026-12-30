import { describe, expect, it } from 'vitest';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import { sentPrompts } from './sent-prompts';

type Message = GetThreadResponseDto['messages'][number];

function message(
  role: 'user' | 'assistant',
  content: Array<{
    type: string;
    text?: string;
    isSkillInstruction?: boolean;
    isNudge?: boolean;
  }>,
): Message {
  return {
    id: crypto.randomUUID(),
    threadId: 'thread-1',
    createdAt: '2026-10-20T00:00:00.000Z',
    role,
    content,
  } as Message;
}

describe('sentPrompts', () => {
  it('returns the thread’s user prompts oldest first, as they are displayed', () => {
    const messages = [
      message('user', [{ type: 'text', text: 'Opening hours?' }]),
      message('assistant', [{ type: 'text', text: 'Mon–Fri 8–16.' }]),
      message('user', [
        {
          type: 'text',
          text: 'Use the permit skill',
          isSkillInstruction: true,
        },
        { type: 'text', text: 'Draft a parking permit notice' },
      ]),
    ];

    expect(sentPrompts(messages, [])).toEqual([
      'Opening hours?',
      'Draft a parking permit notice',
    ]);
  });

  it('skips reminders the system sent to a routine run', () => {
    const messages = [
      message('user', [{ type: 'text', text: 'Prüfe das Amtsblatt' }]),
      message('assistant', [{ type: 'text', text: 'Keine Treffer.' }]),
      message('user', [
        { type: 'text', text: 'Nobody can read this reply.', isNudge: true },
      ]),
    ];

    expect(sentPrompts(messages, [])).toEqual(['Prüfe das Amtsblatt']);
  });

  it('skips user messages without text, such as image-only ones', () => {
    const messages = [message('user', [{ type: 'image' }])];

    expect(sentPrompts(messages, [])).toEqual([]);
  });

  it('restores the original wording of masked PII, as the thread shows it', () => {
    const messages = [
      message('user', [
        {
          type: 'text',
          text: 'Write to {{pii:PERSON_NAME_1}} about {{pii:IBAN_1}}',
        },
      ]),
    ];
    const piiMasks = [
      { token: '{{pii:PERSON_NAME_1}}', value: 'Erika Muster' },
    ];

    expect(sentPrompts(messages, piiMasks)).toEqual([
      'Write to Erika Muster about {{pii:IBAN_1}}',
    ]);
  });

  it('includes the prompt still waiting for the server as the newest', () => {
    const messages = [
      message('user', [{ type: 'text', text: 'Opening hours?' }]),
    ];

    expect(sentPrompts(messages, [], 'And on weekends?')).toEqual([
      'Opening hours?',
      'And on weekends?',
    ]);
  });

  it('lists a waiting prompt with masked values once, in its original wording', () => {
    const text = 'Check the form of {{pii:PERSON_NAME_1}}';
    const piiMasks = [
      { token: '{{pii:PERSON_NAME_1}}', value: 'Erika Muster' },
    ];

    expect(
      sentPrompts([message('user', [{ type: 'text', text }])], piiMasks, text),
    ).toEqual(['Check the form of Erika Muster']);
  });
});
