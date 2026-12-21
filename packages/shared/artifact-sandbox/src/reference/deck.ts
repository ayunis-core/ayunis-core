import type { ReferenceDataset } from './examples';

export interface DeckReferenceExample {
  readonly slides: readonly { readonly id: string; readonly code: string }[];
  /** The datasets the slides read, as the app would deliver them. */
  readonly datasets: readonly ReferenceDataset[];
}

const BUDGET_DATA: ReferenceDataset = {
  name: 'budget',
  columns: ['year', 'investment', 'operations'],
  rows: [
    ['2024', 3.1, 11.8],
    ['2025', 3.6, 12.2],
    ['2026', 4.4, 12.5],
    ['2027', 5.2, 12.9],
  ],
};

const TITLE_SLIDE = `import { TitleSlide } from '@ayunis/slides';

export default function Slide() {
  return <TitleSlide title="Budget 2027" subtitle="Draft for the municipal council" note="Council meeting, 12 March 2027" />;
}`;

const AGENDA_SLIDE = `import { AgendaSlide } from '@ayunis/slides';

export default function Slide() {
  return <AgendaSlide title="Agenda" items={['The draft at a glance', 'Investment', 'What changes', 'Next steps']} />;
}`;

const FIGURES_SLIDE = `import { KeyFiguresSlide } from '@ayunis/slides';

export default function Slide() {
  return (
    <KeyFiguresSlide
      title="The draft at a glance"
      figures={[
        { value: '20.1 m', label: 'Total budget in EUR', detail: '+5.8 % on 2026' },
        { value: '21 %', label: 'Investment share', detail: '18 % in 2026' },
        { value: '0', label: 'New loans', detail: 'Financed from reserves' },
      ]}
    >
      Source: draft budget, January 2027
    </KeyFiguresSlide>
  );
}`;

const CHART_SLIDE = `import { ChartSlide, SlideChart, useData } from '@ayunis/slides';

// Bound dataset "budget" with the columns year, investment, operations (EUR m).
export default function Slide() {
  const budget = useData('budget');
  return (
    <ChartSlide
      title="Investment keeps rising"
      chart={<SlideChart type="column" data={budget} category="year" series={[{ key: 'investment', label: 'Investment' }, { key: 'operations', label: 'Operations' }]} stacked labels valueTitle="EUR m" />}
    >
      <ul>
        <li>Investment grows every year</li>
        <li>Operations rise more slowly</li>
        <li>Draft, not yet adopted</li>
      </ul>
    </ChartSlide>
  );
}`;

const COLUMNS_SLIDE = `import { ColumnsSlide } from '@ayunis/slides';

export default function Slide() {
  return (
    <ColumnsSlide
      title="What changes"
      columns={[
        <><h3>New</h3><ul><li>School renovation fund</li><li>Two IT positions</li></ul></>,
        <><h3>Unchanged</h3><ul><li>Fees for daycare</li><li>Library hours</li></ul></>,
      ]}
    />
  );
}`;

const TABLE_SLIDE = `import { ContentSlide } from '@ayunis/slides';

const rows = [['Schools', '4.1', '+12 %'], ['Roads', '2.7', '+3 %'], ['Administration', '6.3', '+1 %']];

export default function Slide() {
  return (
    <ContentSlide title="Budget by department (EUR m)">
      <table>
        <thead><tr><th>Department</th><th>2027</th><th>Change</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
      </table>
      <p className="mt-6 text-slide-muted">Source: draft budget, January 2027</p>
    </ContentSlide>
  );
}`;

const BULLETS_SLIDE = `import { ContentSlide } from '@ayunis/slides';

export default function Slide() {
  return (
    <ContentSlide title="Next steps">
      <ul>
        <li>Finance committee review on 10 February</li>
        <li>Digital services in the citizens' office
          <ul><li>Online appointments</li><li>Forms without paper</li></ul>
        </li>
        <li>Council vote on 12 March</li>
      </ul>
    </ContentSlide>
  );
}`;

export const DECK_EXAMPLE: DeckReferenceExample = {
  slides: [
    { id: 'title', code: TITLE_SLIDE },
    { id: 'agenda', code: AGENDA_SLIDE },
    { id: 'figures', code: FIGURES_SLIDE },
    { id: 'investment', code: CHART_SLIDE },
    { id: 'changes', code: COLUMNS_SLIDE },
    { id: 'departments', code: TABLE_SLIDE },
    { id: 'next-steps', code: BULLETS_SLIDE },
  ],
  datasets: [BUDGET_DATA],
};

const EXAMPLE_TEXT = DECK_EXAMPLE.slides
  .map(({ code }, index) => `Slide ${index + 1}:\n\`\`\`jsx\n${code}\n\`\`\``)
  .join('\n\n');

/** How to write a deck's slides, for the model's system prompt. */
export const DECK_REFERENCE = `<deck_reference>
A deck is an ordered list of slides. Each slide is its own React module whose \`export default\` component draws one slide on a fixed 1280 × 720 px stage (16:9, PowerPoint's size). Whatever lies outside the stage is cut off, so keep text short: one message per slide, at most about 5 bullets or 7 table rows.

Import from @ayunis/slides; lucide-react for icons and recharts only for a chart SlideChart can't draw. No network or web fonts; pictures only through SlideImage.

@ayunis/slides, in the Ayunis design:
- TitleSlide title subtitle note: the opening slide
- SectionSlide title subtitle: starts a part of the deck
- AgendaSlide title items={['Part', …]} current: the parts of the deck, numbered; current (1-based) highlights one when the agenda opens a part again
- KeyFiguresSlide title figures={[{ value, label, detail }]} children: two to four important numbers side by side, with a source line as children
- ChartSlide title chart={<SlideChart … />} children: a chart with its takeaways beside it; the chart takes no x, y, width or height
- ContentSlide title, children: text or a table
- ColumnsSlide title columns={[a, b]} or three: content side by side, each column on a card
- ImageTextSlide title image="name" imagePosition="left|right" children: a picture beside text
- Slide background: an empty slide, only for a layout none of the others gives
- SlideChart type="column|bar|line|area|pie|doughnut" data={rows or useData(name)} category="category field" series={['field'] or [{ key, label, color }]} stacked legend labels categoryTitle valueTitle width height: use it for every chart, it stays an editable chart in PowerPoint. bar is horizontal; pie and doughnut use the first series and have no axis titles.
- SlideImage name x y width height fit="cover|contain" alt: a picture bound to the deck under that name with the images parameter. cover fills the box and crops, contain shows the whole picture. A name that isn't bound shows a placeholder.
- Shape type="rect|roundRect|ellipse|line|arrow" x y width height (line and arrow: x1 y1 x2 y2) fill stroke strokeWidth color, children: text inside
- useData(name) reads a dataset bound to the deck: { status: 'loading' | 'ready' | 'unavailable', columns, rows }, rows keyed by column name and empty until ready. Derive values from rows, never hard-code them. SlideChart shows a placeholder until its useData result is ready; wrap other parts that use rows in DataState data={result}.

Write text as plain HTML: h3, p, ul/ol/li (a nested list is the second level), table with thead/tbody/tr/th/td. The layouts size and place the text for a projected slide: never set font sizes, font families or line heights (no fontSize styles, no text-sm or text-xl classes), and don't make a layout of your own when one of the layouts fits.
Vary the slides: AgendaSlide after the title of a deck with several parts, SectionSlide to start a part, KeyFiguresSlide for the few numbers that matter, ChartSlide for a trend or a comparison, ColumnsSlide for side-by-side points, a table only for exact values, and bullets of a few words, three to five per slide.
x and y are px from the stage's top left corner; without them a Shape, chart or picture stays in the flow and fills its parent.
Colours are the design's: primary, accent, soft, surface, text, muted, border, chart-1 to chart-5. Pass them by name (fill="soft"), or in classes (text-slide-primary, bg-slide-soft). Use Tailwind for layout and spacing (flex, grid, gap-8, mt-6), not for colours.

Example deck:

${EXAMPLE_TEXT}
</deck_reference>`;
