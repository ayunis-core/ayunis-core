import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import type { APIRequestContext, Page } from '@playwright/test';
import {
  createArtifactWithTool,
  createChat,
} from '../../src/factories/artifact.factory';
import { addThreadPiiMask } from '../../src/clients/pii-masks.database.client';
import {
  getThread,
  sendThreadMessageWithImage,
} from '../../src/clients/api/threads.client';
import { test, expect } from '../../src/fixtures/test';

const PHOTO_PATH = fileURLToPath(
  new URL(
    '../../../ayunis-core-backend/src/domain/models/infrastructure/adapters/image-generation/fixtures/mobile-hdr.jpg',
    import.meta.url,
  ),
);

const COUNCIL_DECK = [
  `import { TitleSlide } from "@ayunis/slides";

export default function Slide() {
  return <TitleSlide title="Haushalt 2027" subtitle="Entwurf für den Gemeinderat" note="Sitzung am 12. März 2027" />;
}`,
  `import { ContentSlide } from "@ayunis/slides";

export default function Slide() {
  return (
    <ContentSlide title="Tagesordnung">
      <ol><li>Bericht der Kämmerei</li><li>Schwerpunkte 2027</li><li>Aussprache</li><li>Beschluss</li></ol>
    </ContentSlide>
  );
}`,
  `import { ContentSlide } from "@ayunis/slides";

export default function Slide() {
  return (
    <ContentSlide title="Schwerpunkte 2027">
      <ul>
        <li>Zwei Grundschulen sanieren</li>
        <li>Digitale Dienste im Bürgerbüro
          <ul><li>Termine online buchen</li><li>Anträge ohne Papier</li></ul>
        </li>
        <li>Grundsteuer bleibt unverändert</li>
      </ul>
    </ContentSlide>
  );
}`,
  `import { ColumnsSlide } from "@ayunis/slides";

export default function Slide() {
  return (
    <ColumnsSlide
      title="Was sich ändert"
      columns={[
        <><h3>Neu</h3><ul><li>Sanierungsfonds Schulen</li><li>Zwei IT-Stellen</li></ul></>,
        <><h3>Unverändert</h3><ul><li>Kita-Gebühren</li><li>Öffnungszeiten der Bibliothek</li></ul></>,
      ]}
    />
  );
}`,
  `import { ContentSlide } from "@ayunis/slides";

const rows = [["Schulen", "4,1", "+12 %"], ["Straßen", "2,7", "+3 %"], ["Verwaltung", "6,3", "+1 %"]];

export default function Slide() {
  return (
    <ContentSlide title="Haushalt nach Bereichen (Mio. €)">
      <table>
        <thead><tr><th>Bereich</th><th>2027</th><th>Veränderung</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
      </table>
      <p className="mt-6 text-slide-muted">Quelle: Haushaltsentwurf, Januar 2027</p>
    </ContentSlide>
  );
}`,
  `import { ContentSlide, Shape, SlideChart, useData } from "@ayunis/slides";

export default function Slide() {
  const investments = useData("investitionen");
  return (
    <ContentSlide title="Investitionen steigen">
      <SlideChart type="bar" data={investments} category="jahr" series={[{ key: "betrag", label: "Investitionen" }]} labels valueTitle="Mio. €" width={760} height={420} />
      <Shape type="roundRect" x={880} y={180} width={336} height={96} fill="soft" color="primary">Entwurf, noch nicht beschlossen</Shape>
    </ContentSlide>
  );
}`,
  `import { ContentSlide } from "@ayunis/slides";
import { CalendarCheck, FileCheck } from "lucide-react";

export default function Slide() {
  return (
    <ContentSlide title="Bürgerservice digital">
      <div className="flex flex-col gap-8">
        <div className="flex items-center gap-6"><CalendarCheck className="size-16 text-slide-primary" /><span>Termine rund um die Uhr</span></div>
        <div className="flex items-center gap-6"><FileCheck className="size-16 text-slide-primary" /><span>Anträge digital einreichen</span></div>
      </div>
    </ContentSlide>
  );
}`,
  `import { Slide } from "@ayunis/slides";

export default function Highlight() {
  return (
    <Slide>
      <div className="absolute inset-x-16 top-40 h-96 rounded-3xl p-12" style={{ background: "linear-gradient(135deg, #5f55a6, #b3aedc)" }}>
        <h2 className="text-white">Ein Rathaus für alle</h2>
        <p className="text-white">Barrierefrei bis 2028</p>
      </div>
    </Slide>
  );
}`,
  `import { ImageTextSlide } from "@ayunis/slides";

export default function Slide() {
  return <ImageTextSlide title="Das Rathaus" image="rathaus"><p>Saniert bis 2028</p></ImageTextSlide>;
}`,
  `import { ContentSlide, Shape } from "@ayunis/slides";

export default function Slide() {
  return (
    <ContentSlide title="Nächste Schritte">
      <Shape type="rect" x={64} y={260} width={320} height={120} fill="primary">Beschluss im März</Shape>
      <Shape type="arrow" x1={400} y1={320} x2={520} y2={320} stroke="primary" />
      <Shape type="rect" x={536} y={260} width={320} height={120} fill="soft" color="primary">Umsetzung ab April</Shape>
      <p className="absolute bottom-16 left-16">Ansprechpartnerin: {"{{pii:PERSON_NAME_1}}"}</p>
    </ContentSlide>
  );
}`,
];

const INVESTMENTS = {
  name: 'investitionen',
  columns: ['jahr', 'betrag'],
  rows: [
    ['2025', 3.6],
    ['2026', 0],
    ['2027', 5.2],
  ],
};

// The stage is 1280 × 720 px at 96 px per inch; an inch is 914400 EMU.
const EMU_PER_PX = 914400 / 96;

/** Uploads the photo with a message and returns its `[image ref: …]`. */
async function uploadPhoto(api: APIRequestContext, chat: string) {
  const response = await sendThreadMessageWithImage(api, chat, 'Das Rathaus', {
    name: 'rathaus.jpg',
    mimeType: 'image/jpeg',
    buffer: await readFile(PHOTO_PATH),
  });
  expect(response.ok()).toBe(true);
  const message = (await getThread(api, chat)).messages.find(
    (candidate) =>
      candidate.role === 'user' &&
      candidate.content.some((content) => content.type === 'image'),
  );
  if (!message) throw new Error('The photo was not stored with a message');
  return `${message.id}:0`;
}

interface ExportedDeck {
  /** The slides' XML, in deck order. */
  readonly slides: string[];
  readonly zip: JSZip;
}

async function exportDeck(
  page: Page,
  api: APIRequestContext,
): Promise<ExportedDeck> {
  const chat = await createChat(api);
  await addThreadPiiMask(chat, 'person_name', 1, 'Erika Mustermann');
  const deckId = await createArtifactWithTool(api, chat, 'create_deck', {
    title: 'Haushalt 2027',
    slides: COUNCIL_DECK,
    datasets: [INVESTMENTS],
    images: [{ name: 'rathaus', image_ref: await uploadPhoto(api, chat) }],
  });
  await page.goto(`/chats/${chat}?artifactId=${deckId}`);
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    page.getByTestId('deck-export-pptx').click(),
  ]);
  expect(download.suggestedFilename()).toBe('Haushalt 2027.pptx');
  const path = await download.path();
  await download.saveAs(test.info().outputPath('Haushalt 2027.pptx'));
  const zip = await JSZip.loadAsync(await readFile(path));
  const slides = await Promise.all(
    COUNCIL_DECK.map((_, index) =>
      zip.file(`ppt/slides/slide${index + 1}.xml`)!.async('string'),
    ),
  );
  return { slides, zip };
}

/**
 * Where a part's relation of the given type points, from the package root.
 * Targets are relative to the `ppt` folder's parts, or absolute.
 */
async function relationTarget(zip: JSZip, relations: string, type: string) {
  const xml = await zip.file(relations)!.async('string');
  const pattern = new RegExp(
    `Type="[^"]*/${type}" Target="(?:\\.\\.|/ppt)/([^"]+)"`,
  );
  const target = pattern.exec(xml)?.[1];
  if (!target) throw new Error(`${relations} has no ${type}`);
  return `ppt/${target}`;
}

/** The chart on the slide (1-based) and the data sheet it was made from. */
async function chartOf(zip: JSZip, slide: number) {
  const chart = await relationTarget(
    zip,
    `ppt/slides/_rels/slide${slide}.xml.rels`,
    'chart',
  );
  const workbook = await relationTarget(
    zip,
    chart.replace(/(chart\d+\.xml)$/, '_rels/$1.rels'),
    'package',
  );
  const book = await JSZip.loadAsync(
    await zip.file(workbook)!.async('arraybuffer'),
  );
  return {
    xml: await zip.file(chart)!.async('string'),
    sheet: await book.file('xl/worksheets/sheet1.xml')!.async('string'),
  };
}

/** The text of a chart's points in a cache (`c:cat` or `c:val`). */
function chartPoints(xml: string, cache: 'cat' | 'val'): string[] {
  const block = new RegExp(`<c:${cache}>.*?</c:${cache}>`, 's').exec(xml);
  return [
    ...(block?.[0] ?? '').matchAll(/<c:pt idx="\d+"><c:v>([^<]*)<\/c:v>/g),
  ].map(([, value]) => value);
}

/** The text of the slide's shapes, one entry per shape. */
function shapeTexts(xml: string): string[] {
  return [...xml.matchAll(/<p:sp>.*?<\/p:sp>/gs)].map(([shape]) =>
    [...shape.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(([, text]) => text).join(''),
  );
}

/** The shape whose text is `text`, with its offset in px. */
function shapeAt(xml: string, text: string): { x: number; y: number } {
  const shape = [...xml.matchAll(/<p:sp>.*?<\/p:sp>/gs)]
    .map(([match]) => match)
    .find((candidate) => candidate.includes(`<a:t>${text}</a:t>`));
  if (!shape) throw new Error(`No shape with the text "${text}"`);
  const [, x, y] = /<a:off x="(\d+)" y="(\d+)"\/>/.exec(shape)!;
  return { x: Number(x) / EMU_PER_PX, y: Number(y) / EMU_PER_PX };
}

/** Each paragraph's level and text. */
function paragraphs(xml: string): { level: number; text: string }[] {
  return [...xml.matchAll(/<a:p>(.*?)<\/a:p>/gs)].map(([, paragraph]) => ({
    level: Number(/<a:pPr[^>]* lvl="(\d+)"/.exec(paragraph)?.[1] ?? 0),
    text: [...paragraph.matchAll(/<a:t>([^<]*)<\/a:t>/g)]
      .map(([, text]) => text)
      .join(''),
  }));
}

test('exports the council deck with native titles, bullets, table cells, photos and a chart from a dataset, and pictures for icons and gradients', async ({
  page,
  api,
}) => {
  test.setTimeout(120_000);
  const { slides, zip } = await exportDeck(page, api);

  // Titles are text in shapes, at the slide's margin under the accent bar.
  expect(shapeTexts(slides[0])).toContain('Haushalt 2027');
  const title = shapeAt(slides[2], 'Schwerpunkte 2027');
  expect(title.x).toBeCloseTo(64, -1);
  expect(title.y).toBeCloseTo(92, -1);

  // Bullets keep their levels; the numbered list stays numbered.
  expect(paragraphs(slides[2])).toEqual(
    expect.arrayContaining([
      { level: 0, text: 'Zwei Grundschulen sanieren' },
      { level: 0, text: 'Digitale Dienste im Bürgerbüro' },
      { level: 1, text: 'Termine online buchen' },
      { level: 1, text: 'Anträge ohne Papier' },
    ]),
  );
  expect(slides[2]).toContain('<a:buChar');
  // LibreOffice restarts the numbering on every item with startAt="1".
  expect(slides[1]).toContain('<a:buAutoNum type="arabicPeriod"/>');

  // Table cells are native table text.
  const table = /<a:tbl>.*<\/a:tbl>/s.exec(slides[4])?.[0] ?? '';
  for (const cell of ['Bereich', 'Schulen', '4,1', '+12 %', 'Verwaltung']) {
    expect(table).toContain(`<a:t>${cell}</a:t>`);
  }

  // The bar chart is a native chart with the dataset's values, also in the
  // data sheet PowerPoint's chart data editor opens.
  expect(slides[5]).toMatch(/<p:graphicFrame>.*<c:chart /s);
  expect(slides[5]).not.toContain('<p:pic>');
  expect(shapeTexts(slides[5])).toContain('Entwurf, noch nicht beschlossen');
  const chart = await chartOf(zip, 6);
  expect(chart.xml).toContain('<c:barDir val="bar"/>');
  expect(chartPoints(chart.xml, 'cat')).toEqual(['2025', '2026', '2027']);
  expect(chartPoints(chart.xml, 'val')).toEqual(['3.6', '0', '5.2']);
  expect(chart.xml).toContain('<c:v>Investitionen</c:v>');
  expect(chart.xml).toContain('<a:t>Mio. €</a:t>');
  expect(chart.sheet).toContain('<c r="B3"><v>0</v></c>');

  // Icons and the gradient are pictures; their text stays native.
  expect(slides[6]).toContain('<p:pic>');
  expect(shapeTexts(slides[6])).toContain('Termine rund um die Uhr');
  expect(slides[7]).toContain('<p:pic>');
  expect(shapeTexts(slides[7])).toContain('Ein Rathaus für alle');

  // The bound photo is a native picture, cropped to its box.
  expect(slides[8]).toMatch(/<p:pic>.*<a:srcRect /s);
  expect(shapeTexts(slides[8])).toContain('Saniert bis 2028');

  // Shapes keep their text; the arrow is a line with an arrowhead.
  expect(shapeTexts(slides[9])).toContain('Beschluss im März');
  expect(slides[9]).toContain('prst="line"');
  expect(slides[9]).toContain('<a:tailEnd type="triangle"');

  // The chat's PII tokens carry the real values in the file.
  expect(shapeTexts(slides[9])).toContain(
    'Ansprechpartnerin: Erika Mustermann',
  );
  expect(slides.join('')).not.toContain('{{pii:');

  // PowerPoint asks to repair a paragraph with more than one a:pPr.
  for (const xml of slides) {
    for (const [paragraph] of xml.matchAll(/<a:p>.*?<\/a:p>/gs)) {
      expect(paragraph.match(/<a:pPr\b/g)?.length ?? 0).toBeLessThanOrEqual(1);
    }
  }
});
