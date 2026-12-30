import type { TableCell, TableRow } from 'mdast';
import type { BuildVisual } from '#/directive.ts';
import { textOf, visual, type VisualNode } from '#/nodes.ts';
import { body, skeleton, title } from './header.ts';
import { asPlainTable, readTable } from './table.ts';

/** A table with periods as columns as a plan; without bars it stays one. */
export const schedule: BuildVisual = (
  directive,
  { pending, render, isCutOff },
) => {
  if (pending) return [skeleton('schedule')];
  const { label, children } = directive;
  const { table, others } = readTable(children, isCutOff);
  const [header, ...rows] = table?.children ?? [];
  const periods = header?.children.slice(1) ?? [];
  const names = periods.map(periodName);
  if (!rows.some((row) => barsOf(row, names.length).length > 0)) {
    return asPlainTable(directive, render);
  }
  const letters = lettersPerPeriod(rows, names);
  return [
    visual('visual-schedule', {}, [
      ...(label ? [title(label)] : []),
      visual('visual-schedule-table', { periods: names.length, letters }, [
        visual('visual-schedule-periods', {}, [
          visual('visual-schedule-period', {}, header.children[0].children),
          ...periods.map((period) =>
            visual('visual-schedule-period', {}, period.children),
          ),
        ]),
        ...rowsOf(rows, names),
      ]),
      ...body(render(others)),
    ]),
  ];
};

function rowsOf(rows: readonly TableRow[], names: readonly string[]) {
  let groups = 0;
  return rows.flatMap((row): VisualNode[] => {
    const [name] = row.children;
    if (isHeading(row)) {
      if (!textOf(name).trim()) return [];
      groups += 1;
      const periods = names.length;
      return [visual('visual-schedule-group', { periods }, name.children)];
    }
    return [
      visual('visual-schedule-track', {}, [
        visual('visual-schedule-name', {}, name.children),
        ...track(row, names, groups > 0 && groups % 2 === 0),
      ]),
    ];
  });
}

/** A bold name counts as a heading even with dashes in the empty cells. */
function isHeading({ children: [name, ...cells] }: TableRow): boolean {
  const isBold =
    name.children.length === 1 && name.children[0].type === 'strong';
  return cells
    .map((cell) => textOf(cell).trim())
    .every((text) => (isBold ? EMPTY.test(text) : !text));
}

/** The track's bars and gaps, one after the other. */
function track(row: TableRow, names: readonly string[], soft: boolean) {
  const bars = barsOf(row, names.length);
  return names.flatMap((_, period): VisualNode[] => {
    const bar = bars.find(({ from, to }) => from <= period && period <= to);
    if (!bar) return [visual('visual-schedule-gap', {}, [])];
    if (bar.from !== period) return [];
    const covered = [...new Set([names[bar.from], names[bar.to]])].join(' – ');
    const span = bar.text ? `${covered}: ` : covered;
    return [
      visual(
        'visual-schedule-bar',
        {
          periods: bar.to - bar.from + 1,
          accent: soft ? 'soft' : 'strong',
        },
        [
          visual('visual-schedule-span', {}, [{ type: 'text', value: span }]),
          ...bar.content,
        ],
      ),
    ];
  });
}

interface Bar {
  readonly from: number;
  readonly to: number;
  readonly text: string;
  readonly content: TableCell['children'];
}

/** Equal neighbouring cells are one bar. */
function barsOf(row: TableRow, periods: number): Bar[] {
  const bars: Bar[] = [];
  row.children.slice(1, periods + 1).forEach((cell, period) => {
    const text = textOf(cell).trim();
    if (EMPTY.test(text)) return;
    const last = bars.at(-1);
    const isMark = MARK.test(text);
    const shown = isMark ? '' : text;
    if (last?.to === period - 1 && last.text === shown) {
      bars[bars.length - 1] = { ...last, to: period };
      return;
    }
    const content = isMark ? [] : cell.children;
    bars.push({ from: period, to: period, text: shown, content });
  });
  return bars;
}

function lettersPerPeriod(
  rows: readonly TableRow[],
  names: readonly string[],
): number {
  const bars = rows.flatMap((row) => barsOf(row, names.length));
  return Math.max(
    ...names.map(longestWord),
    ...bars.map(({ from, to, text }) =>
      Math.ceil(longestWord(text) / (to - from + 1)),
    ),
  );
}

function longestWord(text: string): number {
  // A masked name's own length isn't known here.
  const shown = text.replace(CITATION, '').replace(MASKED_NAME, 'Mustermann');
  return Math.max(
    ...shown
      .split(/[\s/-]+/)
      .map(({ length }) =>
        length > UNBROKEN ? Math.min(Math.ceil(length / 2), UNBROKEN) : length,
      ),
  );
}

/** A longer word is hyphenated, so that it doesn't widen every period. */
const UNBROKEN = 18;
const EMPTY = /^[-–—./]*$/;
/** Fills a cell without saying anything: "x", "✓", "███". */
const MARK = /^(?:\[?[xX]\]?|[✓✔✅☑●•■▪█▓▒░⬛🟦🟩🟪➡→*=#]️?)+$/u;
const MASKED_NAME = /\{\{pii:[^{}]*\}\}/g;
const CITATION = /\{\{(?!pii:)[^{}]*\}\}/g;

function periodName(cell: TableCell): string {
  return textOf(cell).replace(CITATION, '').replace(/\s+/g, ' ').trim();
}
