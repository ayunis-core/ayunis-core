import type { PhrasingContent, TableRow } from 'mdast';
import type { ContainerDirective, LeafDirective } from 'mdast-util-directive';
import type { BlockNode } from '#/nodes.ts';

/** One marker line, with the blocks up to its closing line. */
export interface Directive {
  readonly label?: PhrasingContent[];
  readonly attributes: Readonly<Record<string, string | null | undefined>>;
  readonly children: BlockNode[];
}

export interface BuildContext {
  /** The visual is still being written, so its end is a placeholder. */
  readonly pending: boolean;
  /** Turns the blocks inside a visual into what they show as. */
  readonly render: (blocks: BlockNode[]) => BlockNode[];
  /** The answer stopped in the middle of this table row. */
  readonly isCutOff: (row: TableRow) => boolean;
}

export type BuildVisual = (
  directive: Directive,
  context: BuildContext,
) => BlockNode[];

export function readDirective(
  node: ContainerDirective | LeafDirective,
): Directive {
  const attributes = node.attributes ?? {};
  if (node.type === 'leafDirective') {
    return { label: nonEmpty(node.children), attributes, children: [] };
  }
  const [first, ...rest] = node.children;
  return first?.type === 'paragraph' && first.data?.directiveLabel
    ? { label: nonEmpty(first.children), attributes, children: rest }
    : { attributes, children: node.children };
}

/** The value if it is one of the allowed ones; anything else is ignored. */
export function oneOf<Value extends string>(
  allowed: readonly Value[],
  value: string | null | undefined,
): Value | undefined {
  return allowed.find((candidate) => candidate === value);
}

function nonEmpty(label: PhrasingContent[]): PhrasingContent[] | undefined {
  return label.length > 0 ? label : undefined;
}
