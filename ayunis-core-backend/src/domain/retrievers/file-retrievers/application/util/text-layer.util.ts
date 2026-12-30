import { Logger } from '@nestjs/common';
import { UnprocessableDocumentError } from 'src/domain/retrievers/file-retrievers/application/file-retriever.errors';
import type { FileRetrieverRegistry } from 'src/domain/retrievers/file-retrievers/application/services/file-retriever-handler.registry';
import type { FileRetrieverProcessOptions } from 'src/domain/retrievers/file-retrievers/application/ports/file-retriever.handler.port';
import type { FileRetrieverResult } from 'src/domain/retrievers/file-retrievers/domain/file-retriever-result.entity';
import type { File } from 'src/domain/retrievers/file-retrievers/domain/file.entity';
import { FileRetrieverType } from 'src/domain/retrievers/file-retrievers/domain/value-objects/file-retriever-type.enum';

export type PdfProcessOptions = FileRetrieverProcessOptions & {
  allowLocalParsing?: boolean;
  textLayerFirst?: boolean;
};

const logger = new Logger('PdfTextLayer');

/** The text layer page by page, `null` when the local parser cannot read the PDF. */
async function readTextLayer(
  registry: FileRetrieverRegistry,
  file: File,
): Promise<FileRetrieverResult | null> {
  try {
    return await registry
      .getHandler(FileRetrieverType.NPM_PDF_PARSE)
      .processFile(file, { splitPages: true });
  } catch (error) {
    logger.warn(
      { fileName: file.filename, err: error as Error },
      'Could not read the PDF text layer',
    );
    return null;
  }
}

/**
 * A PDF's text layer when it is usable (or nothing can OCR), else
 * `process` (OCR first). Should OCR reject the document, any text of the
 * layer is still better than none.
 */
export async function readTextLayerFirst(
  registry: FileRetrieverRegistry,
  file: File,
  canOcr: boolean,
  process: () => Promise<FileRetrieverResult>,
): Promise<FileRetrieverResult> {
  const textLayer = await readTextLayer(registry, file);
  if (textLayer && (textLayer.hasUsableTextLayer() || !canOcr))
    return textLayer;
  try {
    return await process();
  } catch (error) {
    if (error instanceof UnprocessableDocumentError && textLayer?.hasText())
      return textLayer;
    throw error;
  }
}
