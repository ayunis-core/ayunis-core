import { describe, expect, it } from 'vitest';
import { resolveSpeakerTokens } from '@/conversation/shared/lib/markdown/speaker-token';

describe('resolveSpeakerTokens', () => {
  it('names every speaker token and leaves other tokens and malformed ones as they are', () => {
    const names = new Map([[1, 'Anna Schmidt']]);

    expect(
      resolveSpeakerTokens(
        '- {{speaker:1}} (Vorsitz)\n- {{speaker:12}} an {{pii:PERSON_NAME_1}} {{speaker:}}',
        (number) => names.get(number) ?? `Speaker ${number}`,
      ),
    ).toBe(
      '- Anna Schmidt (Vorsitz)\n- Speaker 12 an {{pii:PERSON_NAME_1}} {{speaker:}}',
    );
  });
});
