import { describe, expect, it } from 'vitest';
import {
  askUserQuestions,
  chooseOther,
  dropOther,
  EMPTY_DRAFT,
  isOtherChecked,
  pickOption,
  draftAnswer,
} from '@/conversation/features/ask-user/model/ask-user';
import { isPlainReply } from '@/conversation/features/ask-user/model/open-ask-user-call';

const question = {
  question: 'Was kostet Sie die meiste Zeit?',
  options: ['E-Mails', 'Vorlagen'],
  multiSelect: true,
};

describe('question drafts', () => {
  it('keeps a single answer to a single-choice question, replacing the earlier pick and the free text', () => {
    const typed = chooseOther(EMPTY_DRAFT, false, 'Protokolle');
    expect(pickOption(typed, 'Amtsleitung', false)).toEqual({
      selected: ['Amtsleitung'],
      otherChosen: false,
      text: '',
    });
  });

  it('drops the picked option of a single-choice question once the free text is chosen', () => {
    const picked = pickOption(EMPTY_DRAFT, 'Amtsleitung', false);
    expect(chooseOther(picked, false).selected).toEqual([]);
  });

  it('adds to the picks of a multiple-choice question and removes a picked option again', () => {
    const picked = pickOption(EMPTY_DRAFT, 'E-Mails', true);
    const both = pickOption(picked, 'Vorlagen', true);
    expect(both.selected).toEqual(['E-Mails', 'Vorlagen']);
    expect(pickOption(both, 'E-Mails', true).selected).toEqual(['Vorlagen']);
  });

  it('checks the free text when it holds text, and sends it with the picks of a multiple-choice question', () => {
    const draft = {
      ...pickOption(EMPTY_DRAFT, 'E-Mails', true),
      text: ' Protokolle ',
    };
    expect(isOtherChecked(draft)).toBe(true);
    expect(draftAnswer(question, draft)).toEqual({
      question: question.question,
      selected: ['E-Mails'],
      text: 'Protokolle',
    });
  });

  it('sends no free text once its option is unchecked', () => {
    const draft = chooseOther(EMPTY_DRAFT, true, 'Protokolle');
    expect(draftAnswer(question, dropOther(draft)).text).toBe('');
  });
});

describe('askUserQuestions', () => {
  it('reads questions the model sent as a JSON string, so the card still shows them', () => {
    const asked = [
      { question: 'Rolle?', options: ['A', 'B'], multiSelect: false },
    ];
    expect(askUserQuestions({ questions: JSON.stringify(asked) })).toEqual(
      asked,
    );
  });

  it('reads a JSON string whose German quotes end in a plain quote, as the tool accepts it', () => {
    const sent =
      '[{"question": "Anrede?", "options": ["Mit „Sie" ansprechen", "Mit Vornamen"], "multiSelect": false}]';
    expect(askUserQuestions({ questions: sent })).toEqual([
      {
        question: 'Anrede?',
        options: ['Mit „Sie“ ansprechen', 'Mit Vornamen'],
        multiSelect: false,
      },
    ]);
  });
});

describe('isPlainReply', () => {
  it('lets only plain text answer a waiting card, so a picked skill or an image is not dropped', () => {
    expect(isPlainReply({})).toBe(true);
    expect(isPlainReply({ skillId: 'skill-1' })).toBe(false);
    expect(isPlainReply({ images: [new File([], 'a.png')] })).toBe(false);
  });
});
