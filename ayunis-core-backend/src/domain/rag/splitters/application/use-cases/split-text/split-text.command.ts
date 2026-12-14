import type { SplitterType } from 'src/domain/rag/splitters/domain/splitter-type.enum';
import type { SplitterMetadata } from 'src/domain/rag/splitters/application/ports/splitter.handler.port';

export class SplitTextCommand {
  constructor(
    public readonly text: string,
    public readonly type: SplitterType,
    public readonly metadata?: SplitterMetadata,
  ) {}
}
