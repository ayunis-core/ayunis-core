import type { BuildVisual } from '#/directive.ts';
import { frame, isVisual } from '#/nodes.ts';
import { tasksOf } from './checklist.ts';
import { body, header, skeleton } from './header.ts';

export const card: BuildVisual = (directive, { pending, render }) => {
  const blocks = render(directive.children);
  const badges = isVisual(blocks[0], 'visual-badges') ? [blocks[0]] : [];
  return frame('visual-card', { pending, ...tasksOf(blocks) }, [
    ...header(directive, badges),
    ...body(blocks.slice(badges.length)),
    ...(pending ? [skeleton('text')] : []),
  ]);
};
