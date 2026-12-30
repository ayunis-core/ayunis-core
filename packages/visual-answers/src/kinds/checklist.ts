import type { List, ListItem } from 'mdast';
import type { BuildContext } from '#/directive.ts';
import type { VisualElementName, VisualTasksProps } from '#/elements.ts';
import { isVisual, visual, type BlockNode, type VisualNode } from '#/nodes.ts';

export function isChecklist(list: List): boolean {
  return list.children.some((item) => typeof item.checked === 'boolean');
}

/** A task list inside a visual. */
export function checklist(
  list: List,
  render: BuildContext['render'],
): VisualNode {
  return visual(
    'visual-checklist',
    {},
    list.children.map((item) =>
      visual('visual-check-item', {}, checkItem(item, render)),
    ),
  );
}

/** The first paragraph is the box's label; what follows stays below it. */
function checkItem(
  { checked, children }: ListItem,
  render: BuildContext['render'],
): BlockNode[] {
  const [first, ...rest] = children;
  return typeof checked === 'boolean' && first?.type === 'paragraph'
    ? [visual('visual-check', { checked }, first.children), ...render(rest)]
    : render(children);
}

const WITH_TASKS: readonly VisualElementName[] = [
  'visual-card',
  'visual-column',
  'visual-list',
];

/** Counts the checklist items of a visual, without those of visuals in it. */
export function tasksOf(blocks: readonly BlockNode[]): VisualTasksProps {
  const checks = blocks.flatMap(checksIn);
  return checks.length > 0
    ? {
        tasks: checks.length,
        tasksDone: checks.filter((checked) => checked).length,
      }
    : {};
}

function checksIn(block: BlockNode): boolean[] {
  if (isVisual(block, 'visual-check')) {
    return [block.data.hProperties.checked === true];
  }
  if (WITH_TASKS.some((name) => isVisual(block, name))) return [];
  return 'children' in block ? block.children.flatMap(checksIn) : [];
}
