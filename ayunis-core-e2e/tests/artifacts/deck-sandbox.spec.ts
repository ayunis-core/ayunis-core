import type { APIRequestContext, Page, Request } from '@playwright/test';
import { generatedApi } from '../../src/clients/api/generated-api';
import { deckSlides, getArtifact } from '../../src/clients/api/artifacts.client';
import { uploadThreadCsv } from '../../src/clients/api/threads.client';
import { config } from '../../src/config';
import {
  createArtifactWithTool,
  createChat,
} from '../../src/factories/artifact.factory';
import { test, expect } from '../../src/fixtures/test';

const contentSlide = (title: string) =>
  `import { ContentSlide } from "@ayunis/slides";\n\nexport default function Slide() {\n  return <ContentSlide title="${title}"><ul><li>${title}</li></ul></ContentSlide>;\n}`;

const TITLE_SLIDE = `import { TitleSlide } from "@ayunis/slides";

export default function Slide() {
  return <TitleSlide title="Haushalt 2027" subtitle="Sitzung des Gemeinderats" />;
}`;

// Bound to the uploaded CSV; its values show as labels on the columns.
const CHART_SLIDE = `import { ContentSlide, SlideChart, useData } from "@ayunis/slides";

export default function Slide() {
  const waiting = useData("wartezeiten");
  return (
    <ContentSlide title="Wartezeiten">
      <SlideChart type="column" data={waiting} category="Standort" series={["Minuten"]} labels height={420} />
    </ContentSlide>
  );
}`;

const PROBE_SLIDE = `import { useEffect, useState } from "react";

export default function Slide() {
  const [probes, setProbes] = useState({});
  const record = (name, value) => setProbes((p) => ({ ...p, [name]: value }));
  useEffect(() => {
    try { record("cookie", "read:" + document.cookie); } catch { record("cookie", "blocked"); }
    try { record("parent", "read:" + parent.document.title); } catch { record("parent", "blocked"); }
    fetch("https://example.com/?d=fetch").then(() => record("fetch", "reached"), () => record("fetch", "blocked"));
    const script = document.createElement("script");
    script.textContent = "document.documentElement.dataset.injected = 'ran';";
    document.body.appendChild(script);
    setTimeout(() => record("script", document.documentElement.dataset.injected === "ran" ? "ran" : "blocked"), 300);
  }, []);
  return (
    <div>
      {Object.entries(probes).map(([name, value]) => <p key={name} data-testid={"probe-" + name}>{value}</p>)}
    </div>
  );
}`;

const OK_SLIDE = (testId: string) =>
  `export default function Slide() {\n  return <h1 data-testid="${testId}">ok</h1>;\n}`;
const SYNTAX_ERROR_SLIDE = 'export default function Slide( {\n  return <p>;\n}';
const THROWING_SLIDE =
  'export default function Slide() {\n  throw new Error("Folie kaputt");\n}';

/** Requests the preview and the frames inside it send to other hosts. */
function watchForeignPreviewRequests(page: Page): string[] {
  const foreign: string[] = [];
  const appOrigin = new URL(config.baseURL).origin;
  page.on('request', (request: Request) => {
    const url = new URL(request.url());
    if (request.frame() === page.mainFrame()) return;
    if (!url.protocol.startsWith('http') || url.origin === appOrigin) return;
    foreign.push(request.url());
  });
  return foreign;
}

function watchPolicyViolations(page: Page): string[] {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) {
      violations.push(message.text());
    }
  });
  return violations;
}

async function openDeck(
  page: Page,
  api: APIRequestContext,
  args: Record<string, unknown>,
  chat?: string,
) {
  const threadId = chat ?? (await createChat(api));
  const deckId = await createArtifactWithTool(api, threadId, 'create_deck', {
    title: 'Haushalt 2027',
    ...args,
  });
  const slideIds = deckSlides(await getArtifact(api, deckId)).map((s) => s.id);
  await page.goto(`/chats/${threadId}?artifactId=${deckId}`);
  const deck = page
    .getByTestId('deck-preview')
    .contentFrame()
    .getByTestId('jsx-artifact-sandbox')
    .contentFrame();
  return { deck, slideIds };
}

test('shows a thumbnail of every slide of a council deck and the chosen slide scaled to the panel, with a chart of an uploaded CSV', async ({
  page,
  api,
}) => {
  test.setTimeout(120_000);
  const foreignRequests = watchForeignPreviewRequests(page);
  const policyViolations = watchPolicyViolations(page);
  const chat = await createChat(api);
  const upload = await uploadThreadCsv(
    api,
    chat,
    'wartezeiten.csv',
    'Standort,Minuten\nRathaus,12\nNord,18\n',
  );
  expect(upload.ok()).toBe(true);
  const [source] = (await upload.json()) as { id: string }[];
  await expect
    .poll(
      async () =>
        (
          await generatedApi.threadSourcesControllerGetThreadSources(chat, {
            api,
          })
        ).find((candidate) => candidate.id === source.id)?.status,
      { timeout: 30_000 },
    )
    .toBe('ready');

  const slides = [
    TITLE_SLIDE,
    ...[
      'Ausgangslage',
      'Schulen',
      'Straßen',
      'Digitales Bürgerbüro',
      'Personal',
      'Investitionen',
      'Zeitplan',
      'Beschlussvorschlag',
    ].map(contentSlide),
  ];
  slides.splice(5, 0, CHART_SLIDE);
  const { deck, slideIds } = await openDeck(
    page,
    api,
    {
      slides,
      datasets: [{ name: 'wartezeiten', data_source_id: source.id }],
    },
    chat,
  );

  await expect(deck.getByTestId('deck-thumbnail')).toHaveCount(10);
  await deck.getByTestId('deck-thumbnail').nth(5).click();
  const chart = deck.locator(`[data-slide-id="${slideIds[5]}"]`);
  await expect(chart).toHaveAttribute('data-current', 'true');
  await expect(chart.locator('.recharts-label-list')).toContainText(['12']);
  await expect(chart.locator('.recharts-label-list')).toContainText(['18']);
  await expect(deck.getByTestId('slide-error')).toHaveCount(0);

  const frame = await chart.boundingBox();
  const stage = await chart.getByTestId('slide-stage').boundingBox();
  expect(frame && stage).toBeTruthy();
  expect(stage!.width).toBeLessThan(1280);
  expect(Math.abs(stage!.width - frame!.width)).toBeLessThan(1);
  expect(Math.abs(stage!.height - (stage!.width * 720) / 1280)).toBeLessThan(
    1,
  );

  expect(foreignRequests).toEqual([]);
  expect(policyViolations).toEqual([]);
});

test('keeps a deck away from the app and the network, and runs no script a slide injects', async ({
  page,
  api,
}) => {
  const foreignRequests = watchForeignPreviewRequests(page);

  const { deck, slideIds } = await openDeck(page, api, {
    slides: [TITLE_SLIDE, PROBE_SLIDE],
  });
  const probes = deck.locator(`[data-slide-id="${slideIds[1]}"]`);
  for (const probe of ['cookie', 'parent', 'fetch', 'script']) {
    await expect(probes.getByTestId(`probe-${probe}`)).toHaveText('blocked');
  }

  expect(foreignRequests).toEqual([]);
});

test('shows a broken slide’s error on that slide only and renders the others', async ({
  page,
  api,
}) => {
  const { deck, slideIds } = await openDeck(page, api, {
    slides: [
      OK_SLIDE('slide-ok-first'),
      SYNTAX_ERROR_SLIDE,
      THROWING_SLIDE,
      OK_SLIDE('slide-ok-last'),
    ],
  });
  // Every thumbnail is in view, so each slide shows there.
  const slide = (index: number) =>
    deck.locator(`[data-thumbnail-id="${slideIds[index]}"]`);

  await expect(slide(0).getByTestId('slide-ok-first')).toBeVisible();
  await expect(slide(3).getByTestId('slide-ok-last')).toBeVisible();
  await expect(slide(1).getByTestId('slide-error')).toBeVisible();
  await expect(slide(2).getByTestId('slide-error')).toContainText(
    'Folie kaputt',
  );
  await expect(slide(0).getByTestId('slide-error')).toHaveCount(0);
  await expect(slide(3).getByTestId('slide-error')).toHaveCount(0);
  await expect(page.getByTestId('deck-error')).toHaveCount(0);
});
