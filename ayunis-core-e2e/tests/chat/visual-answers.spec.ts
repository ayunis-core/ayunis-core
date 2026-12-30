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
