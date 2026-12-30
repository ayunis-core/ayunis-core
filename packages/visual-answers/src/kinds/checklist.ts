import type { List } from 'mdast';
import type { BuildContext } from '#/directive.ts';
import { visual, type VisualNode } from '#/nodes.ts';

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
      visual(
        'visual-check-item',
        { checked: item.checked ?? undefined },
        render(item.children),
      ),
    ),
  );
}
