import {
  readDirective,
  type BuildVisual,
  type Directive,
} from '#/directive.ts';
import { frame, paragraph, visual, type BlockNode } from '#/nodes.ts';
import { tasksOf } from './checklist.ts';
import { body, header, skeleton } from './header.ts';

interface Column {
  readonly directive?: Directive;
  readonly blocks: BlockNode[];
}

export const columns: BuildVisual = (
  { label, children },
  { pending, render },
) => {
  const { before, parts } = splitColumns(children);
  const filled = parts.map(({ directive, blocks }, index) => {
    const content = render(blocks);
    return visual('visual-column', tasksOf(content), [
      ...(directive ? header(directive) : []),
      ...body(content),
      ...(pending && index === parts.length - 1 ? [skeleton('text')] : []),
    ]);
  });
  if (pending && filled.length === 0) {
    filled.push(visual('visual-column', {}, [skeleton('text')]));
  }
  return [
    ...(label ? header({ label, attributes: {} }) : []),
    ...render(before),
    ...frame('visual-columns', { pending, count: filled.length }, filled),
  ];
};

/** A column's line outside `columns` is only its title. */
export const strayColumn: BuildVisual = ({ label }) =>
  label ? [paragraph([{ type: 'strong', children: label }])] : [];

function splitColumns(blocks: readonly BlockNode[]) {
  const before: BlockNode[] = [];
  const parts: Column[] = [];
  for (const block of blocks) {
    if (block.type === 'leafDirective' && block.name === 'column') {
      parts.push({ directive: readDirective(block), blocks: [] });
    } else {
      (parts.at(-1)?.blocks ?? before).push(block);
    }
  }
  return { before, parts };
}
