import { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';
import { sanitizeHtmlContent } from 'src/common/util/sanitize-html-content';
import { SpreadsheetContent } from 'src/domain/artifacts/domain/value-objects/spreadsheet-content';
import { DeckContent } from 'src/domain/artifacts/domain/value-objects/deck-content';

type ContentNormalizer = (content: string) => string;

const identity: ContentNormalizer = (content) => content;

const CONTENT_NORMALIZERS = {
  [ArtifactType.DOCUMENT]: sanitizeHtmlContent,
  [ArtifactType.SPREADSHEET]: (content: string) =>
    SpreadsheetContent.parse(content).serialize(),
  [ArtifactType.DIAGRAM]: identity,
  [ArtifactType.JSX]: identity,
  [ArtifactType.DECK]: (content: string) =>
    DeckContent.parse(content).serialize(),
} satisfies Record<ArtifactType, ContentNormalizer>;

export function prepareContentForWrite(
  type: ArtifactType,
  content: string,
): string {
  if (!Object.prototype.hasOwnProperty.call(CONTENT_NORMALIZERS, type)) {
    throw new Error(`Unsupported artifact type: ${String(type)}`);
  }

  return CONTENT_NORMALIZERS[type](content);
}
