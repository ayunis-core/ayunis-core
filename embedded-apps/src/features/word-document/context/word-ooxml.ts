import { WordReadError } from '@/features/word-document/context/word-read-error';
import {
  child,
  children,
  readParagraph,
  readStyles,
  type WordParagraph,
} from '@/features/word-document/context/word-paragraph';

const PACKAGE_NS = 'http://schemas.microsoft.com/office/2006/xmlPackage';
const MAX_OOXML_LENGTH = 2_000_000;
const MAX_DOCUMENT_DEPTH = 48;

export type WordBlock =
  WordParagraph | { kind: 'table'; rows: WordBlock[][][] };

type Styles = ReturnType<typeof readStyles>;

function packagePart(root: Element, name: string): Element | undefined {
  const part = Array.from(root.children).find(
    (entry) =>
      entry.namespaceURI === PACKAGE_NS &&
      entry.getAttributeNS(PACKAGE_NS, 'name') === name,
  );
  return (
    part?.getElementsByTagNameNS(PACKAGE_NS, 'xmlData')[0]?.firstElementChild ??
    undefined
  );
}

function readTable(table: Element, styles: Styles, depth: number): WordBlock {
  const rows = children(table, 'tr').map((row) =>
    children(row, 'tc').map((cell) => readBlocks(cell, styles, depth)),
  );
  return { kind: 'table', rows };
}

function readBlocks(
  container: Element,
  styles: Styles,
  depth: number,
): WordBlock[] {
  if (depth > MAX_DOCUMENT_DEPTH) throw new WordReadError('too_large');

  return children(container).flatMap((element): WordBlock[] => {
    switch (element.localName) {
      case 'p': {
        const paragraph = readParagraph(element, styles);
        return paragraph ? [paragraph] : [];
      }
      case 'tbl':
        return [readTable(element, styles, depth + 1)];
      case 'sdt':
      case 'sdtContent':
      case 'customXml':
      case 'ins':
        return readBlocks(element, styles, depth + 1);
      default:
        return [];
    }
  });
}

function hasContent(blocks: WordBlock[]): boolean {
  return blocks.some((block) =>
    block.kind === 'table'
      ? block.rows.some((row) => row.some(hasContent))
      : Boolean(block.text.trim()),
  );
}

export function readWordOoxml(ooxml: string): WordBlock[] {
  if (ooxml.length > MAX_OOXML_LENGTH) throw new WordReadError('too_large');
  if (ooxml.includes('<!DOCTYPE')) throw new WordReadError('unavailable');

  const xml = new DOMParser().parseFromString(ooxml, 'application/xml');
  if (xml.getElementsByTagName('parsererror').length)
    throw new WordReadError('unavailable');
  const root = xml.documentElement;
  const document = packagePart(root, '/word/document.xml') ?? root;
  const body = child(document, 'body');
  if (!body) throw new WordReadError('unavailable');

  const styles = readStyles(packagePart(root, '/word/styles.xml'));
  const blocks = readBlocks(body, styles, 0);
  if (!hasContent(blocks)) throw new WordReadError('empty');
  return blocks;
}
