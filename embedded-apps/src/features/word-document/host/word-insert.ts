export type WordInsertOutcome = 'applied' | 'targetChanged' | 'targetProtected';

const PARAGRAPH_BOUNDARY = '<p><br></p>';

export interface WordInsertionTarget {
  insert(
    this: void,
    html: string,
    signal: AbortSignal,
  ): Promise<WordInsertOutcome>;
  release(): Promise<void>;
}

export class WordInsertionUnavailable extends Error {
  constructor(readonly reason: Exclude<WordInsertOutcome, 'applied'>) {
    super(reason);
  }
}

export function supportsWordInsertion(): boolean {
  return Office.context.requirements.isSetSupported('WordApi', '1.3');
}

export async function captureWordInsertionTarget(
  signal: AbortSignal,
): Promise<WordInsertionTarget> {
  return Word.run(async (context) => {
    signal.throwIfAborted();
    assertWritableDocument();
    const document = Office.context.document;
    const url = document.url;
    const range = selectionEnd(context);
    const position = inspectPosition(range);
    await context.sync();
    signal.throwIfAborted();
    assertWritablePosition(position);

    range.track();
    const target = createTarget(range, document, url, position.paragraph.text);
    try {
      await context.sync();
      signal.throwIfAborted();
      return target;
    } catch (error) {
      void target.release().catch(() => undefined);
      throw error;
    }
  });
}

function createTarget(
  range: Word.Range,
  document: Office.Document,
  url: string,
  paragraphText: string,
): WordInsertionTarget {
  let insertion: Promise<WordInsertOutcome> | undefined;
  let disposal: Promise<void> | undefined;
  return {
    insert(html, signal) {
      if (insertion || disposal) return Promise.resolve('targetChanged');
      insertion = insertAtTarget(
        { range, document, url, paragraphText },
        html,
        signal,
      );
      return insertion;
    },
    release() {
      disposal ??= releaseRange(range, insertion);
      return disposal;
    },
  };
}

interface CapturedPosition {
  readonly range: Word.Range;
  readonly document: Office.Document;
  readonly url: string;
  readonly paragraphText: string;
}

async function insertAtTarget(
  target: CapturedPosition,
  html: string,
  signal: AbortSignal,
): Promise<WordInsertOutcome> {
  const { range, document, url, paragraphText } = target;
  if (Office.context.document !== document || document.url !== url) {
    return 'targetChanged';
  }

  return Word.run(range, async (context) => {
    signal.throwIfAborted();
    assertWritableDocument();
    const relation = range.compareLocationWith(selectionEnd(context));
    const position = inspectPosition(range);
    await context.sync();
    signal.throwIfAborted();
    assertWritablePosition(position);
    if (
      relation.value !== Word.LocationRelation.equal ||
      position.paragraph.text !== paragraphText
    ) {
      return 'targetChanged';
    }

    // Word otherwise merges the first block with the existing paragraph.
    const content = paragraphText.trim()
      ? PARAGRAPH_BOUNDARY + html + PARAGRAPH_BOUNDARY
      : html;
    range.insertHtml(content, Word.InsertLocation.replace);
    await context.sync();
    return 'applied';
  });
}

function selectionEnd(context: Word.RequestContext): Word.Range {
  return context.document.getSelection().getRange(Word.RangeLocation.end);
}

function inspectPosition(range: Word.Range) {
  const paragraph = range.paragraphs.getFirst().load('text');
  const control = range.parentContentControlOrNullObject.load('cannotEdit');
  return { paragraph, control };
}

function assertWritableDocument(): void {
  if (Office.context.document.mode === Office.DocumentMode.ReadOnly) {
    throw new WordInsertionUnavailable('targetProtected');
  }
}

function assertWritablePosition({
  control,
}: ReturnType<typeof inspectPosition>): void {
  if (!control.isNullObject && control.cannotEdit) {
    throw new WordInsertionUnavailable('targetProtected');
  }
}

async function releaseRange(
  range: Word.Range,
  insertion?: Promise<WordInsertOutcome>,
) {
  await insertion?.catch(() => undefined);
  await Word.run(range, async (context) => {
    range.untrack();
    await context.sync();
  });
}
