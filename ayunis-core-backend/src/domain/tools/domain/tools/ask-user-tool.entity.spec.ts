import { AskUserTool } from './ask-user-tool.entity';

const questions = [
  {
    question: 'Wie darf ich Sie ansprechen?',
    options: ['Mit Vornamen', 'Mit Nachnamen'],
    multiSelect: false,
  },
];

describe('AskUserTool', () => {
  it('accepts questions the model sent as a JSON string instead of rejecting the call', () => {
    expect(
      new AskUserTool().validateParams({
        questions: JSON.stringify(questions),
      }),
    ).toEqual({ questions });
  });

  // German low quotes the model closes with a plain quote break the string's JSON.
  it('accepts a JSON string whose German quotes end in a plain quote', () => {
    const sent =
      '[{"question": "Wie darf ich Sie ansprechen?", "options": ["Mit Vorname (z. B. „Hallo Maria")", "Einfach „Sie" ohne Namen"], "multiSelect": false}]';

    expect(new AskUserTool().validateParams({ questions: sent })).toEqual({
      questions: [
        {
          question: 'Wie darf ich Sie ansprechen?',
          options: [
            'Mit Vorname (z. B. „Hallo Maria“)',
            'Einfach „Sie“ ohne Namen',
          ],
          multiSelect: false,
        },
      ],
    });
  });

  // A rejected call leaves an empty card and makes the model ask again.
  it('accepts as many questions and options as the model sends', () => {
    const many = Array.from({ length: 4 }, (_, index) => ({
      question: `Frage ${index + 1}?`,
      options: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
      multiSelect: false,
    }));

    expect(new AskUserTool().validateParams({ questions: many })).toEqual({
      questions: many,
    });
  });

  it('still rejects questions that are no list', () => {
    expect(() =>
      new AskUserTool().validateParams({ questions: 'Wie heißen Sie?' }),
    ).toThrow();
  });
});
