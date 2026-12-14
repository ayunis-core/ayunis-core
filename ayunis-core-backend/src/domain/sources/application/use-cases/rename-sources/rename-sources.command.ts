import type { SourceRename } from 'src/domain/sources/application/ports/source-batch-write.repository.port';

export class RenameSourcesCommand {
  constructor(public readonly renames: SourceRename[]) {}
}
