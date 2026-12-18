import type { Page } from '@playwright/test';
import { deckSlides, getArtifact } from '../../src/clients/api/artifacts.client';
import {
  permitTextOnlyLanguageModel,
  permitVisionLanguageModel,
} from '../../src/clients/api/models.client';
import { callToolInThread } from '../../src/clients/api/runs.client';
import {
  createArtifactWithTool,
  createChat,
} from '../../src/factories/artifact.factory';
import { sendMessage } from '../../src/flows/chat.flow';
import { test, expect } from '../../src/fixtures/test';

// A slide under test throws on purpose, and Playwright reports errors of the
// sandbox frames as page errors.
test.use({ allowPageErrors: true });

const TITLE_SLIDE = `import { TitleSlide } from "@ayunis/slides";

export default function Slide() {
  return <TitleSlide title="Haushalt 2027" subtitle="Sitzung des Gemeinderats" note="12. März 2027" />;
}`;

const THROWING_SLIDE =
  'export default function Slide() {\n  throw new Error("Folie kaputt");\n}';

const LONG_LIST_SLIDE = `import { ContentSlide } from "@ayunis/slides";

const points = Array.from({ length: 24 }, (_, i) => "Maßnahme " + (i + 1) + ": Sanierung und Ausbau der kommunalen Einrichtungen");

export default function Slide() {
  return (
    <ContentSlide title="Alle Maßnahmen">
      <ul>{points.map((p) => <li key={p}>{p}</li>)}</ul>
    </ContentSlide>
  );
}`;

const SMALL_BOX_SLIDE = `import { Slide } from "@ayunis/slides";

export default function Box() {
  return (
    <Slide>
      <div style={{ width: 300, height: 80, overflow: "hidden" }}>
        <p>Die Verwaltung schlägt vor, die Mittel für die Sanierung der Grundschulen um zwölf Prozent zu erhöhen und die Digitalisierung des Bürgerbüros im zweiten Quartal abzuschließen.</p>
      </div>
    </Slide>
  );
}`;

// The layouts of the slide reference's example deck: a check must find
// nothing on them.
const PRIORITIES_SLIDE = `import { ContentSlide } from "@ayunis/slides";

export default function Slide() {
  return (
    <ContentSlide title="Schwerpunkte 2027">
      <ul>
        <li>Zwei Grundschulen sanieren</li>
        <li>Digitales Bürgerbüro
          <ul><li>Termine online</li><li>Formulare ohne Papier</li></ul>
        </li>
        <li>Grundsteuer-Hebesatz unverändert</li>
      </ul>
    </ContentSlide>
  );
}`;

const COLUMNS_SLIDE = `import { ColumnsSlide } from "@ayunis/slides";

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
}`;

const TABLE_SLIDE = `import { ContentSlide } from "@ayunis/slides";

const rows = [["Schulen", "4,1", "+12 %"], ["Straßen", "2,7", "+3 %"], ["Verwaltung", "6,3", "+1 %"]];

export default function Slide() {
  return (
    <ContentSlide title="Haushalt nach Bereich (Mio. EUR)">
      <table>
        <thead><tr><th>Bereich</th><th>2027</th><th>Änderung</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
      </table>
      <p className="mt-6 text-slide-muted">Quelle: Haushaltsentwurf, Januar 2027</p>
    </ContentSlide>
  );
}`;

const AGENDA_SLIDE = `import { AgendaSlide } from "@ayunis/slides";

export default function Slide() {
  return <AgendaSlide title="Tagesordnung" items={["Der Entwurf auf einen Blick", "Investitionen", "Was sich ändert", "Nächste Schritte"]} />;
}`;

const FIGURES_SLIDE = `import { KeyFiguresSlide } from "@ayunis/slides";

export default function Slide() {
  return (
    <KeyFiguresSlide
      title="Der Entwurf auf einen Blick"
      figures={[
        { value: "20,1 Mio.", label: "Haushalt in EUR", detail: "+5,8 % gegenüber 2026" },
        { value: "21 %", label: "Investitionsquote", detail: "2026: 18 %" },
        { value: "0", label: "Neue Kredite", detail: "Finanziert aus Rücklagen" },
      ]}
    >
      Quelle: Haushaltsentwurf, Januar 2027
    </KeyFiguresSlide>
  );
}`;

const CHART_SLIDE = `import { ChartSlide, SlideChart, useData } from "@ayunis/slides";

export default function Slide() {
  const budget = useData("budget");
  return (
    <ChartSlide
      title="Investitionen steigen weiter"
      chart={<SlideChart type="column" data={budget} category="year" series={[{ key: "investment", label: "Investitionen" }, { key: "operations", label: "Betrieb" }]} stacked labels valueTitle="Mio. EUR" />}
    >
      <ul><li>Investitionen wachsen jedes Jahr</li><li>Betrieb steigt langsamer</li><li>Entwurf, noch nicht beschlossen</li></ul>
    </ChartSlide>
  );
}`;

// A chart drawn with recharts itself and an icon, both pictures in PowerPoint.
const RAW_CHART_SLIDE = `import { ContentSlide } from "@ayunis/slides";
import { Landmark } from "lucide-react";
import { Bar, BarChart, XAxis, YAxis } from "recharts";

const rows = [{ year: "2026", amount: 4.4 }, { year: "2027", amount: 5.2 }];

export default function Slide() {
  return (
    <ContentSlide title="Investitionen">
      <div className="flex gap-8">
        <Landmark className="size-24 text-slide-primary" />
        <BarChart width={700} height={400} data={rows}><XAxis dataKey="year" /><YAxis /><Bar dataKey="amount" fill="#5f55a6" /></BarChart>
      </div>
    </ContentSlide>
  );
}`;

const BUDGET_DATASET = {
  name: 'budget',
  columns: ['year', 'investment', 'operations'],
  rows: [
    ['2024', 3.1, 11.8],
    ['2025', 3.6, 12.2],
    ['2026', 4.4, 12.5],
    ['2027', 5.2, 12.9],
  ],
};

/** The check's result, as the mock model answers with it in one piece. */
async function checkDeck(
  page: Page,
  args: Record<string, unknown>,
): Promise<string> {
  const answers = page.getByTestId('assistant-message');
  await expect(answers.first()).toBeVisible();
  const before = await answers.count();
  await sendMessage(
    page,
    `E2E call tool: ${JSON.stringify({ name: 'check_artifact', arguments: args })}`,
  );
  const answer = answers.nth(before);
  await expect(answer).toContainText('tool-result::Checked version', {
    timeout: 60_000,
  });
  return (await answer.textContent()) ?? '';
}

test('checks a new deck slide by slide, reports a broken slide and text that does not fit with screenshots, and the panel asks the assistant to fix the slide', async ({
  page,
  api,
}) => {
  test.setTimeout(150_000);
  const chat = await createChat(
    api,
    undefined,
    await permitVisionLanguageModel(api),
  );
  const deckId = await createArtifactWithTool(api, chat, 'create_deck', {
    title: 'Haushalt 2027',
    slides: [TITLE_SLIDE, THROWING_SLIDE, LONG_LIST_SLIDE, SMALL_BOX_SLIDE],
  });
  const ids = deckSlides(await getArtifact(api, deckId)).map(({ id }) => id);

  await page.goto(`/chats/${chat}`);
  const result = await checkDeck(page, { artifact_id: deckId, version: 1 });

  expect(result).toContain('all 4 slides');
  expect(result).toContain(`Problems on slide 2 (ID ${ids[1]})`);
  expect(result).toContain('Folie kaputt');
  expect(result).toContain(`Problems on slide 3 (ID ${ids[2]})`);
  expect(result).toMatch(/runs past the slide['’]s bottom edge by \d+ px/);
  expect(result).toContain(`Problems on slide 4 (ID ${ids[3]})`);
  expect(result).toMatch(/doesn['’]t fit its 300 × 80 px box/);
  expect(result).toContain('the box cuts it off');
  expect(result).toContain(`No problems on slide 1 (ID ${ids[0]})`);
  // Slides 3, 4 and 1; the broken slide's error says it all.
  expect(result).toContain('Screenshots attached, in this order: slide 3, slide 4, slide 1.');
  expect(result).toContain('[images:3]');

  await page.goto(`/chats/${chat}?artifactId=${deckId}`);
  const slideError = page.getByTestId('deck-slide-error');
  await expect(slideError).toHaveCount(1);
  await expect(slideError).toHaveAttribute('data-slide-id', ids[1]);
  await slideError.getByTestId('deck-slide-fix').click();
  const request = page.getByTestId('user-message').last();
  await expect(request).toContainText(deckId);
  await expect(request).toContainText(ids[1]);
  await expect(request).toContainText('Folie kaputt');
});

test('finds nothing on the reference deck, names what becomes an image in PowerPoint, checks only the slide an edit changed, and sends a model without vision no screenshot', async ({
  page,
  api,
}) => {
  test.setTimeout(150_000);
  const chat = await createChat(
    api,
    undefined,
    await permitTextOnlyLanguageModel(api),
  );
  const deckId = await createArtifactWithTool(api, chat, 'create_deck', {
    title: 'Haushalt 2027',
    slides: [
      TITLE_SLIDE,
      AGENDA_SLIDE,
      FIGURES_SLIDE,
      CHART_SLIDE,
      COLUMNS_SLIDE,
      TABLE_SLIDE,
      PRIORITIES_SLIDE,
      RAW_CHART_SLIDE,
    ],
    datasets: [BUDGET_DATASET],
  });
  const ids = deckSlides(await getArtifact(api, deckId)).map(({ id }) => id);

  await page.goto(`/chats/${chat}`);
  const first = await checkDeck(page, { artifact_id: deckId });
  expect(first).toContain(
    `No problems on ${ids.map((id, i) => `slide ${i + 1} (ID ${id})`).join(', ')}.`,
  );
  expect(first).not.toContain('Problems');
  expect(first).not.toContain('[images:');
  // Only the last slide has parts PowerPoint shows as pictures; the
  // SlideChart on slide 4 stays a chart.
  expect(first).toContain('Becomes an image in PowerPoint');
  expect(first).toContain(
    `slide 8 (ID ${ids[7]}): an icon; a chart drawn with recharts`,
  );
  expect(first).not.toContain(`slide 4 (ID ${ids[3]}):`);

  await callToolInThread(api, chat, 'edit_deck', {
    artifact_id: deckId,
    expected_version: 1,
    operations: [{ op: 'replace', slide_id: ids[3], code: LONG_LIST_SLIDE }],
  });
  await page.reload();
  const second = await checkDeck(page, { artifact_id: deckId });
  expect(second).toContain('the slide version 2 changed, of 8');
  expect(second).toContain(`Problems on slide 4 (ID ${ids[3]})`);
  for (const unchanged of ids.filter((id) => id !== ids[3])) {
    expect(second).not.toContain(unchanged);
  }
  expect(second).not.toContain('Becomes an image in PowerPoint');
  expect(second).not.toContain('[images:');
});
