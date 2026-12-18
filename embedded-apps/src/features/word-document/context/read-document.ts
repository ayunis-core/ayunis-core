import type {
  WordDocumentAdapter,
  WordDocumentRead,
  WordReadTarget,
} from '@/features/word-document/host/word-document';
import {
  fingerprintWordContent,
  type WordSelectionSnapshots,
} from '@/features/word-document/context/selection-snapshots';
import { readWordOoxml } from '@/features/word-document/context/word-ooxml';
import {
  WordReadError,
  type WordReadErrorCode,
} from '@/features/word-document/context/word-read-error';

export const WORD_READ_DOCUMENT_TOOL = 'word__read_document';
const MAX_RESULT_LENGTH = 30_000;

export interface WordReadDependencies {
  readonly adapter: WordDocumentAdapter;
  readonly signal: AbortSignal;
  readonly snapshots: WordSelectionSnapshots;
}

function readTarget(params: Record<string, unknown>): WordReadTarget {
  const { target } = params;
  if (
    Object.keys(params).length !== 1 ||
    (target !== 'body' && target !== 'selection')
  ) {
    throw new WordReadError('invalid_target');
  }
  return target;
}

function readFailure(error: unknown, target?: WordReadTarget): string {
  const code = error instanceof WordReadError ? error.code : 'unavailable';
  const messages: Record<WordReadErrorCode, string> = {
    empty:
      target === 'selection'
        ? 'The selection contains no readable text. Select text in Word and try again.'
        : 'The document body contains no readable text.',
    too_large:
      'This target is too large to read. Ask the user to select a smaller part of the document.',
    invalid_target:
      'Choose either the open document body or the current selection.',
    unavailable:
      'Word could not read this target. Ask the user to reselect the text or paste it into the chat.',
  };
  return JSON.stringify({ target, error: code, message: messages[code] });
}

async function serializeRead(
  target: WordReadTarget,
  source: WordDocumentRead,
  { signal, snapshots }: WordReadDependencies,
): Promise<string> {
  const blocks = readWordOoxml(source.ooxml);
  const sourceSnapshotId = source.retain ? crypto.randomUUID() : undefined;
  const result = JSON.stringify({ target, blocks, sourceSnapshotId });
  if (result.length > MAX_RESULT_LENGTH) throw new WordReadError('too_large');

  if (source.retain && sourceSnapshotId) {
    const fingerprint = await fingerprintWordContent(JSON.stringify(blocks));
    signal.throwIfAborted();
    const range = await source.retain();
    if (signal.aborted) {
      void range.release().catch(() => undefined);
      signal.throwIfAborted();
    }
    snapshots.capture({ id: sourceSnapshotId, fingerprint, source: range });
  }
  return result;
}

export async function executeWordReadDocument(
  params: Record<string, unknown>,
  deps: WordReadDependencies,
): Promise<string | undefined> {
  let target: WordReadTarget | undefined;
  try {
    deps.signal.throwIfAborted();
    const requested = readTarget(params);
    target = requested;
    return await deps.adapter.read(requested, deps.signal, (source) =>
      serializeRead(requested, source, deps),
    );
  } catch (error) {
    return deps.signal.aborted ? undefined : readFailure(error, target);
  }
}
