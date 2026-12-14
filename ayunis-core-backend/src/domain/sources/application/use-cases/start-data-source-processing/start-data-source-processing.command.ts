import type { DataSourceFileKind } from 'src/domain/sources/domain/data-source-file-kind.type';
import type { SourceCreator } from 'src/domain/sources/domain/source-creator.enum';

export class StartDataSourceProcessingCommand {
  readonly fileData: Buffer;
  readonly fileName: string;
  readonly kind: DataSourceFileKind;
  /**
   * Called with the number of sources this file will create (one per data
   * sheet) before any of them exist. Only the parse can determine that count,
   * but only the caller knows its capacity rule — the callback lets it reject
   * an oversized workbook while rejection is still free, throwing its own
   * module's limit error.
   */
  readonly ensureCapacityFor?: (sourceCount: number) => void;
  readonly createdBy?: SourceCreator;

  constructor(params: {
    fileData: Buffer;
    fileName: string;
    kind: DataSourceFileKind;
    ensureCapacityFor?: (sourceCount: number) => void;
    createdBy?: SourceCreator;
  }) {
    this.fileData = params.fileData;
    this.fileName = params.fileName;
    this.kind = params.kind;
    this.ensureCapacityFor = params.ensureCapacityFor;
    this.createdBy = params.createdBy;
  }
}
