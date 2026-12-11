export const ASK_USER_TOOL_NAME = 'ask_user';

export interface AskUserQuestion {
  readonly question: string;
  readonly options: readonly string[];
  readonly multiSelect: boolean;
}

export interface AskUserQuestionAnswer {
  readonly question: string;
  readonly selected: readonly string[];
  readonly text: string;
}

/** What the model reads back: the card's answers, or a reply written in the chat instead. */
export type AskUserAnswer =
  | { readonly answers: readonly AskUserQuestionAnswer[] }
  | { readonly reply: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asStrings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function toQuestion(value: unknown): AskUserQuestion | null {
  if (!isRecord(value) || typeof value.question !== 'string') return null;
  return {
    question: value.question,
    options: asStrings(value.options),
    multiSelect: value.multiSelect === true,
  };
}

/**
 * Closes „Sie" as „Sie“: the plain quote the model closed it with ends the
 * JSON string early. The backend's AskUserTool repairs it the same way.
 */
function closeGermanQuotes(text: string): string {
  let result = '';
  let open = false;
  for (const char of text) {
    if (open && char === '"') {
      result += '“';
      open = false;
      continue;
    }
    if (char === '„') open = true;
    else if (char === '“' || char === '”' || char === '\n') open = false;
    result += char;
  }
  return result;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function parsedList(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  return parseJson(value) ?? parseJson(closeGermanQuotes(value)) ?? value;
}

/**
 * The questions of a call; a call still streaming may hold only some. The
 * model sometimes sends them as a JSON string, which the tool accepts too.
 */
export function askUserQuestions(params: unknown): AskUserQuestion[] {
  const questions = isRecord(params) ? parsedList(params.questions) : null;
  if (!Array.isArray(questions)) return [];
  return questions.flatMap((value) => toQuestion(value) ?? []);
}

function toQuestionAnswer(value: unknown): AskUserQuestionAnswer | null {
  if (!isRecord(value) || typeof value.question !== 'string') return null;
  return {
    question: value.question,
    selected: asStrings(value.selected),
    text: typeof value.text === 'string' ? value.text : '',
  };
}

/** The answer a result holds, or null for a result the user did not give. */
export function parseAskUserAnswer(result: string): AskUserAnswer | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(result);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  if (typeof parsed.reply === 'string') return { reply: parsed.reply };
  if (!Array.isArray(parsed.answers)) return null;
  return {
    answers: parsed.answers.flatMap((value) => toQuestionAnswer(value) ?? []),
  };
}

/** What the user has chosen on one question of an open card. */
export interface QuestionDraft {
  readonly selected: readonly string[];
  /** The free-text option was clicked; text in it checks it as well. */
  readonly otherChosen: boolean;
  readonly text: string;
}

export const EMPTY_DRAFT: QuestionDraft = {
  selected: [],
  otherChosen: false,
  text: '',
};

export function isOtherChecked(draft: QuestionDraft): boolean {
  return draft.otherChosen || draft.text.trim() !== '';
}

/** Picking an option: in a single-choice question it replaces everything else, the free text included. */
export function pickOption(
  draft: QuestionDraft,
  option: string,
  multiSelect: boolean,
): QuestionDraft {
  if (!multiSelect) return { selected: [option], otherChosen: false, text: '' };
  const selected = draft.selected.includes(option)
    ? draft.selected.filter((item) => item !== option)
    : [...draft.selected, option];
  return { ...draft, selected };
}

/** Clicking into or typing in the free-text option checks it. */
export function chooseOther(
  draft: QuestionDraft,
  multiSelect: boolean,
  text = draft.text,
): QuestionDraft {
  return {
    selected: multiSelect ? draft.selected : [],
    otherChosen: true,
    text,
  };
}

/** Unchecking the free-text option of a multiple-choice question drops its text. */
export function dropOther(draft: QuestionDraft): QuestionDraft {
  return { ...draft, otherChosen: false, text: '' };
}

export function isDraftAnswered(draft: QuestionDraft): boolean {
  return draft.selected.length > 0 || draft.text.trim() !== '';
}

export function draftAnswer(
  { question }: AskUserQuestion,
  draft: QuestionDraft,
): AskUserQuestionAnswer {
  return {
    question,
    selected: draft.selected,
    text: isOtherChecked(draft) ? draft.text.trim() : '',
  };
}
