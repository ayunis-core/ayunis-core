import { afterEach, describe, expect, it } from 'vitest';
import { copiesAnswerText } from './answer-selection';

function renderMessages() {
  document.body.innerHTML = `
    <div data-testid="user-message"><p id="question">Wie hoch ist der Zuschuss?</p></div>
    <div id="answer">
      <div data-copyable="true"><p id="first">Der Zuschuss beträgt 500 Euro.</p></div>
      <div id="card"><p id="card-text">E-Mail an das Bauamt</p></div>
      <div data-copyable="true"><p id="second">Er wird jährlich gezahlt.</p></div>
    </div>`;
  return document.getElementById('answer')!;
}

function select(
  start: string,
  startOffset: number,
  end: string,
  endOffset: number,
): Selection {
  const text = (id: string) => document.getElementById(id)!.firstChild!;
  const range = document.createRange();
  range.setStart(text(start), startOffset);
  range.setEnd(text(end), endOffset);
  const selection = document.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
  return selection;
}

afterEach(() => {
  document.getSelection()?.removeAllRanges();
  document.body.innerHTML = '';
});

describe(copiesAnswerText.name, () => {
  it('counts text selected within the answer, also across a tool card between its paragraphs', () => {
    const answer = renderMessages();

    expect(copiesAnswerText(answer, select('first', 4, 'first', 13))).toBe(
      true,
    );
    expect(copiesAnswerText(answer, select('first', 4, 'second', 8))).toBe(
      true,
    );
  });

  it('does not count text selected only in a tool card of the answer', () => {
    const answer = renderMessages();

    expect(
      copiesAnswerText(answer, select('card-text', 0, 'card-text', 6)),
    ).toBe(false);
  });

  it('does not count a selection that reaches outside the answer', () => {
    const answer = renderMessages();

    expect(copiesAnswerText(answer, select('question', 0, 'first', 8))).toBe(
      false,
    );
  });

  it('does not count a copy without selected text', () => {
    const answer = renderMessages();

    expect(copiesAnswerText(answer, select('first', 4, 'first', 4))).toBe(
      false,
    );
    expect(copiesAnswerText(answer, null)).toBe(false);
  });
});
