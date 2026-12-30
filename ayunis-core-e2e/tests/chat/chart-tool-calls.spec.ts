import type { Page } from '@playwright/test';
import { test, expect } from '../../src/fixtures/test';
import { sendMessage, startThread } from '../../src/flows/chat.flow';

const chartCall = (name: string, args: object) =>
  `E2E call tool: ${JSON.stringify({ name, arguments: args })}`;

const VALUES = {
  xAxis: ['Q1', 'Q2'],
  yAxis: [{ label: 'Anträge', values: [120, 180] }],
  insight: '',
};

const chart = (page: Page, name: string) =>
  page.getByRole('application', { name, exact: true });

test('keeps the charts of the chart tools in a chat that goes on', async ({
  page,
}) => {
  await startThread(
    page,
    chartCall('bar_chart', { chartTitle: 'Balken', ...VALUES }),
  );
  await expect(chart(page, 'Balken')).toBeVisible();

  await page.reload();
  await expect(chart(page, 'Balken')).toBeVisible();
  const download = page.waitForEvent('download');
  await page
    .getByRole('button', {
      name: /^(Diagramm als Bild herunterladen|Download chart as image)$/,
    })
    .click();
  expect((await download).suggestedFilename()).toBe('balken.png');

  await sendMessage(
    page,
    chartCall('line_chart', { chartTitle: 'Linie', ...VALUES }),
  );
  await expect(chart(page, 'Linie')).toBeVisible();
  await expect(chart(page, 'Balken')).toBeVisible();
});
