import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { describe, expect, it } from 'vitest';
import type { VisualElementName } from '#/elements.ts';
import { remarkVisuals, withoutUnfinishedMarker } from '#/index.ts';
import { VISUAL_EXAMPLES } from '#/reference/examples.ts';

interface Node {
  type: string;
  value?: string;
  data?: { hName?: string; hProperties?: Record<string, unknown> };
  children?: Node[];
}

function parse(markdown: string, streaming = false): Node {
  const source = withoutUnfinishedMarker(markdown, streaming);
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkVisuals, { streaming });
  const file = { value: source };
  return processor.runSync(processor.parse(source), file);
}

function nodes(root: Node): Node[] {
  return [root, ...(root.children ?? []).flatMap(nodes)];
}

function elements(root: Node, name: VisualElementName): Node[] {
  return nodes(root).filter((node) => node.data?.hName === name);
}

function props(root: Node, name: VisualElementName) {
  return elements(root, name).map((node) => node.data?.hProperties);
}

function text(root: Node): string {
  return nodes(root)
    .flatMap((node) => node.value ?? [])
    .join('|');
}

/** What only a marker, never the examples' own text, contains. */
const MARKUP = /::|\{|\}|\[|\]/;

describe('model reference', () => {
  const EXPECTED: Record<
    keyof typeof VISUAL_EXAMPLES,
    [VisualElementName, object[]]
  > = {
    card: ['visual-check', [{ checked: true }, { checked: false }]],
    columns: [
      'visual-header',
      [
        { icon: 'laptop', tone: undefined },
        { icon: 'building', tone: undefined },
      ],
    ],
    numberedList: [
      'visual-item',
      [{ number: 1 }, { number: 2 }, { number: 3 }],
    ],
    labelledList: ['visual-item-label', [{}, {}]],
    chart: ['visual-chart', [{ type: 'bar' }]],
    iconCards: ['visual-item', [{ icon: 'users' }, { icon: 'car' }]],
  };

  it.each(Object.entries(VISUAL_EXAMPLES))(
    'teaches a %s the parser understands completely',
    (name, example) => {
      const tree = parse(example);
      const [element, expected] = EXPECTED[name as keyof typeof EXPECTED];

      expect(tree.children).toHaveLength(1);
      expect(text(tree)).not.toMatch(MARKUP);
      expect(props(tree, element)).toEqual(
        expected.map((entry) => expect.objectContaining(entry) as unknown),
      );
    },
  );
});

describe('while an answer streams', () => {
  const ANSWER = `Kurz erklärt:\n${Object.values(VISUAL_EXAMPLES).join('\n\n')}\n\nFertig.`;

  it('never shows a marker, cut off at any character', () => {
    for (let length = 0; length <= ANSWER.length; length++) {
      const shown = text(parse(ANSWER.slice(0, length), true));
      expect(shown, ANSWER.slice(0, length)).not.toMatch(MARKUP);
    }
  });

  it('shows finished parts and one placeholder until the closing line', () => {
    const open = parse(':::card[Antrag]\n- [x] Ausweis\n- [ ] Miet', true);
    const closed = parse(':::card[Antrag]\n- [x] Ausweis\n:::', true);

    expect(text(open)).toBe('Antrag|Ausweis');
    expect(elements(open, 'visual-skeleton')).toHaveLength(1);
    expect(text(closed)).toBe('Antrag|Ausweis');
    expect(elements(closed, 'visual-skeleton')).toHaveLength(0);
  });

  it('shows everything that arrived once the answer stopped early', () => {
    const tree = parse(
      ':::card[Antrag]\n- [x] Ausweis\n- [ ] Miet\n::badge[of',
    );

    expect(text(tree)).toBe('Antrag|Ausweis|Miet');
    expect(elements(tree, 'visual-skeleton')).toHaveLength(0);
  });
});

describe('text that only looks like a marker', () => {
  const TEXT =
    'Mitarbeiter:innen kommen um 10:30 Uhr, Az:XY-12, :smile: {{source:ab|S. 3}} {{url:https://a.de}}';

  it.each([
    TEXT,
    `- ${TEXT}\n- [ ] offen`,
    '::before\n\n::constructor\n\n::1',
    '`:::card`',
  ])('leaves %j as it is', (markdown) => {
    const plain = unified().use(remarkParse).use(remarkGfm);
    expect(text(parse(markdown))).toBe(
      text(plain.runSync(plain.parse(markdown)) as Node),
    );
  });

  it('keeps it inside titles, labels and content', () => {
    const title = 'Mitarbeiter:innen um 10:30 Uhr {{source:ab|S. 3}}';
    const tree = parse(`:::card[${title}]\n::badge[${title}]\n${title}\n:::`);

    expect(text(tree)).toBe([title, title, title].join('|'));
  });
});

describe('markup the model got wrong', () => {
  it('keeps the title and content of an unknown kind', () => {
    expect(text(parse(':::gauge[Auslastung]{max=9}\n80 Prozent\n:::'))).toBe(
      'Auslastung|80 Prozent',
    );
  });

  it('ignores attribute values it does not know', () => {
    const tree = parse(
      ':::list{marker=emoji layout=grid}\n- {icon=dragon} **Amt** Text\n:::',
    );

    expect(text(tree)).toBe('Amt|Text');
    expect(props(tree, 'visual-items')).toEqual([
      { layout: 'rows', ordered: false },
    ]);
  });

  it('keeps all content when visuals are nested, without stray closing lines', () => {
    const tree = parse(
      ':::columns\n::column[A]\n:::card[X]\neins\n:::\n::column[B]\n:::card[Y]\nzwei\n:::\n:::\nEnde',
    );

    expect(text(tree)).toBe('A|X|eins|B|Y|zwei|\nEnde');
  });

  it('keeps what follows a one-line visual opened like a block', () => {
    const tree = parse(':::badge[Neu]\nText\n:::');

    expect(elements(tree, 'visual-badge')).toHaveLength(1);
    expect(text(tree)).toBe('Neu|Text');
  });
});

describe('checklists', () => {
  it('count for the card or column they are in, not for one around or beside it', () => {
    const tree = parse(
      [
        ':::columns',
        '::column[A]',
        '- [x] eins',
        '  - [ ] zwei',
        '- drei',
        '::column[B]',
        '- [ ] vier',
        '',
        ':::card[C]',
        '- [x] fünf',
        ':::',
        ':::',
      ].join('\n'),
    );

    expect(props(tree, 'visual-column')).toEqual([
      { tasks: 2, tasksDone: 1 },
      { tasks: 1, tasksDone: 0 },
    ]);
    expect(props(tree, 'visual-card')).toEqual([
      expect.objectContaining({ tasks: 1, tasksDone: 1 }),
    ]);
  });

  it('keep what follows an item out of its label', () => {
    const tree = parse(':::card\n- [ ] Ausweis\n\n  Kopie genügt.\n:::');

    expect(elements(tree, 'visual-check').map(text)).toEqual(['Ausweis']);
    expect(text(tree)).toBe('Ausweis|Kopie genügt.');
  });
});

describe('list labels', () => {
  const PARTS = [
    'visual-item-label',
    'visual-item-title',
    'visual-item-text',
  ] as const;

  it('finds the label before the title, as the bold start or before a colon', () => {
    const tree = parse(
      [
        ':::list{marker=label}',
        '- 10:30 Uhr: **Termin** im Amt',
        '- **Woche 1**: Antrag',
        '- Woche 2: Bescheid',
        '- ohne Marke',
        ':::',
      ].join('\n'),
    );
    const rows = elements(tree, 'visual-item').map((row) =>
      PARTS.flatMap((part) =>
        elements(row, part).map((node) => [part, text(node)]),
      ),
    );

    expect(rows).toEqual([
      [
        ['visual-item-label', '10:30 Uhr'],
        ['visual-item-title', 'Termin'],
        ['visual-item-text', 'im Amt'],
      ],
      [
        ['visual-item-label', 'Woche 1'],
        ['visual-item-text', 'Antrag'],
      ],
      [
        ['visual-item-label', 'Woche 2'],
        ['visual-item-text', 'Bescheid'],
      ],
      [['visual-item-text', 'ohne Marke']],
    ]);
  });
});

describe('charts', () => {
  const chart = (rows: string[], attributes = '') =>
    [
      `:::chart[Titel]${attributes}`,
      '| Jahr | A | B |',
      '|---|---|---|',
      ...rows,
    ].join('\n');
  const values = (root: Node) =>
    nodes(root).flatMap((node) => node.data?.hProperties?.['data-value'] ?? []);

  it('draw only the columns with numbers', () => {
    const tree = parse(chart(['| 2024 | hoch | 1.200 |', ':::']));

    expect(values(tree)).toEqual([1200]);
    expect(
      nodes(tree)
        .filter((node) => node.data?.hProperties?.['data-series'])
        .map(text),
    ).toEqual(['B']);
  });

  it('stay a table when no column has numbers', () => {
    const tree = parse(chart(['| 2024 | hoch | niedrig |', ':::']));

    expect(elements(tree, 'visual-chart')).toHaveLength(0);
    expect(tree.children?.map((node) => node.type)).toEqual([
      'paragraph',
      'table',
    ]);
    expect(text(tree)).toBe('Titel|Jahr|A|B|2024|hoch|niedrig');
  });

  it('show bars where a pie would hide a series or a negative value', () => {
    const type = (row: string) =>
      props(parse(chart([row, ':::'], '{type=pie}')), 'visual-chart')[0]?.type;

    expect(type('| 2024 | 3 | - |')).toBe('pie');
    expect(type('| 2024 | 3 | 4 |')).toBe('bar');
    expect(type('| 2024 | -3 | - |')).toBe('bar');
  });

  it('are one placeholder until the closing line', () => {
    const open = chart(['| 2024 | 3 | 4 |', '']);

    expect(props(parse(open, true), 'visual-skeleton')).toEqual([
      { shape: 'chart' },
    ]);
    expect(text(parse(open, true))).toBe('');
    expect(elements(parse(`${open}:::`, true), 'visual-chart')).toHaveLength(1);
  });

  it('leave out the row an answer stopped in, since its number may lack digits', () => {
    const rows = ['| 2024 | 3 | 4 |', '| 2025 | 3 | 18.4'];

    expect(values(parse(chart(rows)))).toEqual([3, 4]);
    expect(values(parse(chart(rows.slice(0, 1))))).toEqual([3, 4]);
  });

  it('keep a sentence right below the table out of the data', () => {
    const tree = parse(chart(['| 2024 | 3 | 4 |', 'Es steigt.', ':::']));

    expect(text(elements(tree, 'visual-chart-data')[0])).not.toContain('Es');
    expect(text(elements(tree, 'visual-body')[0])).toBe('Es steigt.');
  });
});
