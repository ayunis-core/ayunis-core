import { WordReadError } from '@/features/word-document/context/word-read-error';

export type WordReadTarget = 'body' | 'selection';

export interface WordSourceRange {
  readonly documentKey: symbol;
  readonly documentUrl: string;
  readonly range: Word.Range;
  release(): Promise<void>;
}

export interface WordDocumentRead {
  readonly ooxml: string;
  readonly retain?: () => Promise<WordSourceRange>;
}

export interface WordDocumentAdapter {
  read<T>(
    target: WordReadTarget,
    signal: AbortSignal,
    consume: (source: WordDocumentRead) => Promise<T>,
  ): Promise<T>;
}

export function createWordDocumentAdapter(): WordDocumentAdapter {
  const documentKey = Symbol('Word document');

  return {
    read(target, signal, consume) {
      return Word.run(async (context) => {
        signal.throwIfAborted();
        const selection =
          target === 'selection' ? context.document.getSelection() : undefined;
        // Keep loaded text off the proxy that may outlive this read.
        const selectionText = selection
          ? context.document.getSelection().load('text')
          : undefined;
        const ooxml = (selection ?? context.document.body).getOoxml();
        const documentUrl = selection ? Office.context.document.url : '';
        await context.sync();
        signal.throwIfAborted();
        if (selectionText && !selectionText.text.trim())
          throw new WordReadError('empty');
        return consume({
          ooxml: ooxml.value,
          retain: selection
            ? () => retainSelection(selection, { documentKey, documentUrl })
            : undefined,
        });
      });
    },
  };
}

async function retainSelection(
  range: Word.Range,
  document: Pick<WordSourceRange, 'documentKey' | 'documentUrl'>,
): Promise<WordSourceRange> {
  const release = async () => {
    await Word.run(range, async (context) => {
      range.untrack();
      await context.sync();
    });
  };
  range.track();
  try {
    await range.context.sync();
    return { ...document, range, release };
  } catch (error) {
    void release().catch(() => undefined);
    throw error;
  }
}
