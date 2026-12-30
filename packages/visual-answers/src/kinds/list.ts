import type { List } from 'mdast';
import { oneOf, type BuildContext, type BuildVisual } from '#/directive.ts';
import type { VisualElements } from '#/elements.ts';
import { frame, isVisual, visual, type BlockNode } from '#/nodes.ts';
import { LIST_LAYOUTS, LIST_MARKERS, type ListMarker } from '#/vocabulary.ts';
import { isChecklist, tasksOf } from './checklist.ts';
import { skeleton, title } from './header.ts';
import { listItem } from './list-item.ts';

export const list: BuildVisual = (
  { label, attributes, children },
  { pending, render },
) => {
  const options = {
    layout: oneOf(LIST_LAYOUTS, attributes.layout) ?? 'rows',
    marker: oneOf(LIST_MARKERS, attributes.marker),
    render,
  };
  const blocks = children.flatMap((block) =>
    block.type === 'list' && !isChecklist(block)
      ? [items(block, options)]
      : render([block]),
  );
  if (pending) appendSkeleton(blocks, options.layout);
  return frame('visual-list', { pending, ...tasksOf(blocks) }, [
    ...(label ? [title(label)] : []),
    ...blocks,
  ]);
};

interface ItemsOptions {
  readonly layout: VisualElements['visual-items']['layout'];
  readonly marker?: ListMarker;
  readonly render: BuildContext['render'];
}

function items(block: List, { layout, marker, render }: ItemsOptions) {
  const ordered = marker ? marker === 'number' : (block.ordered ?? false);
  const first = block.start ?? 1;
  return visual(
    'visual-items',
    { layout, ordered },
    block.children.map((item, index) =>
      listItem(item, {
        marker: ordered ? 'number' : marker,
        number: ordered ? first + index : undefined,
        render,
      }),
    ),
  );
}

function appendSkeleton(blocks: BlockNode[], layout: ItemsOptions['layout']) {
  const last = blocks.at(-1);
  const placeholder = skeleton('item');
  if (isVisual(last, 'visual-items')) {
    last.children.push(placeholder);
  } else {
    blocks.push(visual('visual-items', { layout }, [placeholder]));
  }
}
