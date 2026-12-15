import type { FileType } from 'src/domain/sources/domain/source-type.enum';

export type SourceImportStatus = 'started' | 'ended';

export interface ImportedSource {
  id: string;
  name: string;
  /** Only for file sources; data sources have none. */
  fileType?: FileType;
}

/**
 * Tells the client that the run waits for files an MCP tool imported before
 * its next model call. Only a started import carries the files.
 */
export class RunSourceImport {
  constructor(
    public readonly status: SourceImportStatus,
    public readonly sources: readonly ImportedSource[] = [],
  ) {}
}
