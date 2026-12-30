import { test, expect } from '../../src/fixtures/test';
import { startThread } from '../../src/flows/chat.flow';

const ANSWER = `Das fehlt noch:

:::card[Wohngeldantrag]
::progress[Unterlagen]
- [x] Einkommensnachweis
- [ ] Mietvertrag
- [ ] Personalausweis
::button[Antrag prüfen]
:::`;

test('ticks a checklist, sends it with a button and starts over after a reload', async ({
  page,
  org,
}) => {
  const reply = `${org.defaultModel.provider}::${org.defaultModel.name}`;
  await startThread(page, `E2E answer with:\n${ANSWER}`);
  const card = page.getByTestId('visual-card');
  const progress = card.getByRole('progressbar');
  const lease = card.getByRole('checkbox', { name: 'Mietvertrag' });
  await expect(progress).toHaveAttribute('aria-valuenow', /^33/);

  await lease.press('Space');
  await expect(lease).toBeChecked();
  await expect(progress).toHaveAttribute('aria-valuenow', /^66/);

  await card.getByRole('button', { name: 'Antrag prüfen' }).press('Enter');
  const message = page.getByTestId('user-message').last();
  await expect(message).toContainText('Antrag prüfen');
  await expect(message).toContainText('Einkommensnachweis, Mietvertrag');
  await expect(message).toContainText('Personalausweis');
  await expect(page.getByTestId('assistant-message').last()).toContainText(
    reply,
  );
  await expect(lease).toBeChecked();

  await page.reload();
  await expect(lease).not.toBeChecked();
  await expect(progress).toHaveAttribute('aria-valuenow', /^33/);
  await expect(message).toContainText('Einkommensnachweis, Mietvertrag');
});

const CHART = `:::chart[Anträge pro Quartal]{type=line}
| Quartal | Öffentlich | Privat |
| --- | --- | --- |
| Q1 | 18.200 | 12,5 |
| Q2 | 18.450 | 14 |
:::`;

test('draws a chart from a table of the answer and downloads it', async ({
  page,
}) => {
  await startThread(page, `E2E answer with:\n${CHART}`);
  const chart = page.getByTestId('visual-chart');
  await expect(chart.getByRole('application')).toBeVisible();
  await expect(chart.getByRole('row')).toHaveCount(3);

  const download = page.waitForEvent('download');
  await chart.getByRole('button').click();
  expect((await download).suggestedFilename()).toMatch(/.\.png$/);
});

const FLOWCHART = `\`\`\`mermaid
%%{init: {"securityLevel": "loose", "htmlLabels": true, "themeCSS": "@import url(https://evil.example/css);"}}%%
flowchart TD
  A["Antrag<img src='https://evil.example/a' onerror='window.ranModelCode = true'>"] -->|Ja| B(["Bescheid"]):::success
  C@{ img: "https://evil.example/c", label: "Ablage" }
  B --> C
  click A "javascript:window.ranModelCode = true"
  click B href "https://evil.example/b" _self
\`\`\``;

test('draws a flowchart without running, loading or opening what its code asks for', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  // Mermaid itself, not the grammar that highlights Mermaid code.
  const loadedMermaid = () =>
    requests.some((url) => /\/mermaid\.(?:core|js)/.test(url));
  await startThread(page, 'E2E answer with:\nKein Ablauf.');
  expect(loadedMermaid()).toBe(false);

  await startThread(page, `E2E answer with:\n${FLOWCHART}`);
  const flowchart = page.getByTestId('visual-flowchart');
  await expect(flowchart).toBeVisible();
  expect(loadedMermaid()).toBe(true);
  const steps = flowchart.getByTestId('flowchart-step');
  await expect(steps).toHaveText(['Antrag', 'Bescheid', 'Ablage']);
  const tops: number[] = [];
  for (const step of await steps.all()) {
    await step.click();
    tops.push((await step.boundingBox())?.y ?? 0);
  }
  expect(tops[1]).toBeGreaterThan(tops[0]);
  expect(tops[2]).toBeGreaterThan(tops[1]);

  expect(await page.evaluate(() => 'ranModelCode' in window)).toBe(false);
  expect(requests.filter((url) => url.includes('evil.example'))).toEqual([]);
  await expect(page).toHaveURL(/\/chats\//);
});
