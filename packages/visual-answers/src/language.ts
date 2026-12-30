import type { Nodes } from 'mdast';
import type { BlockNode } from '#/nodes.ts';

const LETTERS = /[äöüß]/i;
/** Common German words that aren't English ones too, as "die" and "am" are. */
const WORDS = new Set(
  'der das dem ein eine einer und oder für von vom mit zum zur bei nach nicht auf woche monat jahr'.split(
    ' ',
  ),
);
const ENDING = /.{3}(?:gung|rung|dung|bung|ungen|keit|heit|schaft|amt|ahme)$/;

/**
 * Marks visuals in German as such. An answer can be German in an English
 * interface, and browsers need the language to hyphenate, which long German
 * words need most. Anything else keeps the language of the page.
 */
export function withLanguage(blocks: BlockNode[]): BlockNode[] {
  for (const block of blocks) {
    if (block.type !== 'visual') continue;
    const lang = languageOf(wordsOf(block));
    if (lang) block.data.hProperties.lang = lang;
  }
  return blocks;
}

/** The text with a space between its parts, such as a title and its content. */
function wordsOf(node: Nodes): string {
  if ('value' in node) return node.value;
  return 'children' in node ? node.children.map(wordsOf).join(' ') : '';
}

function languageOf(text: string): 'de' | undefined {
  const words = text.toLowerCase().split(/[^\p{L}]+/u);
  const isGerman =
    LETTERS.test(text) ||
    words.some((word) => WORDS.has(word) || ENDING.test(word));
  return isGerman ? 'de' : undefined;
}
