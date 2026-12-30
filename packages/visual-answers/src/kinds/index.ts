import type { BuildVisual } from '#/directive.ts';
import { badge } from './badge.ts';
import { button } from './button.ts';
import { card } from './card.ts';
import { chart } from './chart.ts';
import { columns, strayColumn } from './columns.ts';
import { list } from './list.ts';
import { progress } from './progress.ts';
import { schedule } from './schedule.ts';

/**
 * The visuals an answer may contain, by the name on their marker line. A new
 * kind is an entry here, its elements in `elements.ts` and an example in
 * `reference/examples.ts`.
 */

/** `:::name[Title]{…}` up to a closing `:::` line. */
export const CONTAINER_KINDS: ReadonlyMap<string, BuildVisual> = new Map(
  Object.entries({ card, columns, list, chart, schedule }),
);

/** `::name[Label]{…}` on one line. */
export const LEAF_KINDS: ReadonlyMap<string, BuildVisual> = new Map(
  Object.entries({
    badge,
    progress,
    column: strayColumn,
    button,
  }),
);
