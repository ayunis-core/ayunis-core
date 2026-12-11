import { createClientToolRegistry } from '@/shared/model/client-tools';
import type { ClientToolDispatch } from '@/shared/lib/runs';
import { createWordDocumentAdapter } from '@/features/word-document/host/word-document';
import {
  executeWordReadDocument,
  WORD_READ_DOCUMENT_TOOL,
  type WordReadDependencies,
} from '@/features/word-document/context/read-document';
import { createWordSelectionSnapshots } from '@/features/word-document/context/selection-snapshots';

const registry = createClientToolRegistry<
  WordReadDependencies,
  string | undefined
>({
  [WORD_READ_DOCUMENT_TOOL]: {
    execute: ({ params }, dependencies) =>
      executeWordReadDocument(params, dependencies),
  },
});

export function createWordDocumentTools() {
  const adapter = createWordDocumentAdapter();
  const snapshots = createWordSelectionSnapshots();
  const clientTools: ClientToolDispatch<
    WordReadDependencies,
    string | undefined
  > = {
    registry,
    contextKey: adapter,
    invoke: (execute, call, signal) =>
      execute(call, { adapter, signal, snapshots }),
  };
  return { clientTools, snapshots };
}
