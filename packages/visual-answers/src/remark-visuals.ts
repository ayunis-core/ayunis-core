import type {
  BlockContent,
  Paragraph,
  PhrasingContent,
  Root,
  TableRow,
} from 'mdast';
import {
  directiveFromMarkdown,
  type ContainerDirective,
  type LeafDirective,
} from 'mdast-util-directive';
import { directive } from 'micromark-extension-directive';
import type { Processor } from 'unified';
import { readDirective, type BuildVisual } from '#/directive.ts';
import { checklist, isChecklist } from '#/kinds/checklist.ts';
import { flowchart, isMermaid } from '#/kinds/flowchart.ts';
import { CONTAINER_KINDS, LEAF_KINDS } from '#/kinds/index.ts';
import { withLanguage } from '#/language.ts';
import {
  endOffset,
  isVisual,
  paragraph,
  startOffset,
  visual,
  type BlockNode,
} from '#/nodes.ts';
import { finishedBlocks, isLast, isUnclosed } from '#/streaming.ts';

export interface RemarkVisualsOptions {
  /** The text is still being written: unclosed visuals get a placeholder. */
  readonly streaming?: boolean;
}

/**
 * Remark plugin that turns the visuals of an answer (`:::card[Title]`,
 * `::badge[Label]`, see `kinds/`) into the elements of `elements.ts`. What it
 * doesn't know keeps its title and content as ordinary Markdown.
 */
export function remarkVisuals(
  this: Processor,
  { streaming = false }: RemarkVisualsOptions = {},
) {
  // Only blocks: the extension's inline syntax would read "Mitarbeiter:innen"
  // and "10:30 Uhr" as directives.
  const { flow } = directive();
  const data = this.data() as Record<string, unknown[] | undefined>;
  data.micromarkExtensions = [...(data.micromarkExtensions ?? []), { flow }];
  data.fromMarkdownExtensions = [
    ...(data.fromMarkdownExtensions ?? []),
    directiveFromMarkdown(),
  ];

  return (tree: Root, file: { value: unknown }): void => {
    const converter = new VisualConverter(String(file.value), streaming);
    tree.children = converter.convert(tree.children);
  };
}

type AnyDirective = ContainerDirective | LeafDirective;

class VisualConverter {
  constructor(
    private readonly source: string,
    private readonly streaming: boolean,
  ) {}

  /** Replaces the visuals among the blocks and in what the blocks contain. */
  convert(blocks: readonly BlockNode[], inVisual = false): BlockNode[] {
    const hasVisuals = blocks.some(isDirective);
    return groupRows(
      splitLeafContainers(blocks).flatMap((block) =>
        this.convertBlock(block, inVisual, hasVisuals),
      ),
    );
  }

  private convertBlock(
    block: BlockNode,
    inVisual: boolean,
    amongVisuals: boolean,
  ): BlockNode[] {
    if (isDirective(block)) return this.build(block);
    if (isMermaid(block)) {
      const pending = this.streaming && isUnclosed(block, this.source);
      return withLanguage(flowchart(block, pending));
    }
    if (block.type !== 'paragraph')
      return [this.convertNested(block, inVisual)];
    // While streaming, a last `:::` may be the start of a visual.
    const mayHaveMarker =
      amongVisuals || (this.streaming && isLast(block, this.source));
    return mayHaveMarker ? withoutStrayClosing(block) : [block];
  }

  private convertNested(block: BlockNode, inVisual: boolean): BlockNode {
    if (block.type === 'blockquote') {
      block.children = this.convert(block.children, inVisual) as BlockContent[];
      return block;
    }
    if (block.type !== 'list') return block;
    if (inVisual && isChecklist(block)) {
      return checklist(block, this.renderInVisual);
    }
    for (const item of block.children) {
      item.children = this.convert(item.children, inVisual) as BlockContent[];
    }
    return block;
  }

  private readonly renderInVisual = (blocks: BlockNode[]) =>
    this.convert(blocks, true);

  private readonly isCutOff = (row: TableRow) =>
    isLast(row, this.source) && !this.source.trimEnd().endsWith('|');

  private build(node: AnyDirective): BlockNode[] {
    if (node.type === 'leafDirective') return this.buildLeaf(node);
    const { children, ...directive } = readDirective(node);
    const unclosed = this.streaming && isUnclosed(node, this.source);
    const blocks = splitLeafContainers(children);
    const shown = unclosed ? finishedBlocks(blocks, this.source) : blocks;
    const last = shown.at(-1);
    // An unclosed visual inside this one has its own placeholder.
    const placeholderInside =
      last?.type === 'containerDirective' && isUnclosed(last, this.source);
    const build = CONTAINER_KINDS.get(node.name) ?? buildUnknown;
    return withLanguage(
      build(
        { ...directive, children: shown },
        {
          pending: unclosed && !placeholderInside,
          render: this.renderInVisual,
          isCutOff: this.isCutOff,
        },
      ),
    );
  }

  private buildLeaf(node: LeafDirective): BlockNode[] {
    const directive = readDirective(node);
    const build = LEAF_KINDS.get(node.name);
    if (build) {
      return build(directive, {
        pending: false,
        render: this.renderInVisual,
        isCutOff: this.isCutOff,
      });
    }
    if (directive.label) return [paragraph(directive.label)];
    // Hardly meant as a visual, e.g. "::before".
    const value = this.source.slice(startOffset(node), endOffset(node));
    return [paragraph([{ type: 'text', value, position: node.position }])];
  }
}

const buildUnknown: BuildVisual = ({ label, children }, { render }) => [
  ...(label ? [paragraph([{ type: 'strong', children: label }])] : []),
  ...render(children),
];

function isDirective(block: BlockNode): block is AnyDirective {
  return block.type === 'containerDirective' || block.type === 'leafDirective';
}

/**
 * `:::badge[Label]` opens a block that would swallow what follows it, so it
 * counts as `::badge[Label]` with that content after it.
 */
function splitLeafContainers(blocks: readonly BlockNode[]): BlockNode[] {
  return blocks.flatMap((block): BlockNode[] => {
    if (block.type !== 'containerDirective' || !LEAF_KINDS.has(block.name)) {
      return [block];
    }
    const { label = [], children } = readDirective(block);
    const leaf: LeafDirective = {
      type: 'leafDirective',
      name: block.name,
      attributes: block.attributes,
      children: label,
      position: block.position,
    };
    return [leaf, ...splitLeafContainers(children)];
  });
}

/** Drops `:::` lines that close nothing. */
function withoutStrayClosing(block: Paragraph): BlockNode[] {
  const children = block.children.flatMap((node, index): PhrasingContent[] => {
    if (node.type !== 'text') return [node];
    const start = index === 0 ? '(?:^|\\n)' : '\\n';
    const end = index === block.children.length - 1 ? '(?=\\n|$)' : '(?=\\n)';
    const value = node.value.replace(
      new RegExp(`${start}:{3,}[ \\t]*${end}`, 'g'),
      '',
    );
    return value ? [{ ...node, value }] : [];
  });
  return children.length > 0 ? [{ ...block, children }] : [];
}

/** Neighbouring badges, and neighbouring buttons, share a row. */
function groupRows(blocks: readonly BlockNode[]): BlockNode[] {
  const grouped: BlockNode[] = [];
  for (const block of blocks) {
    const last = grouped.at(-1);
    const row = rowOf(block);
    if (!row) {
      grouped.push(block);
    } else if (isVisual(last, row)) {
      last.children.push(block);
    } else {
      grouped.push(visual(row, {}, [block]));
    }
  }
  return grouped;
}

function rowOf(block: BlockNode) {
  if (isVisual(block, 'visual-badge')) return 'visual-badges';
  return isVisual(block, 'visual-button') ? 'visual-buttons' : undefined;
}
