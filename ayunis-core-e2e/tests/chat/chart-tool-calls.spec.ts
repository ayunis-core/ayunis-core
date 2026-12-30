import type { Page } from '@playwright/test';
import { chat, createChat } from '../../src/clients/api/memory.client';
import { reportToolGroups } from '../../src/clients/api/tool-groups.client';
import { addToolCallTurn } from '../../src/clients/tool-calls.database.client';
import { test, expect } from '../../src/fixtures/test';
import { sendMessage } from '../../src/flows/chat.flow';

const CHART_TOOLS = ['bar_chart', 'line_chart', 'pie_chart'];

const VALUES = {
  xAxis: ['Q1', 'Q2'],
  yAxis: [{ label: 'Anträge', values: [120, 180] }],
  insight: '',
};

const VISUAL = `:::chart[Verlauf]{type=line}
| Quartal | Anträge |
| --- | --- |
| Q1 | 120 |
| Q2 | 180 |
:::`;

const chart = (page: Page, name: string) =>
  page.getByRole('application', { name, exact: true });

test('a chat with an earlier chart shows it and draws another one, with the tool or as a visual', async ({
  page,
  api,
}) => {
  const threadId = await createChat(api);
  await addToolCallTurn(threadId, 'bar_chart', {
    chartTitle: 'Balken',
    ...VALUES,
  });

  await page.goto(`/chats/${threadId}`);
  await expect(chart(page, 'Balken')).toBeVisible();
  const download = page.waitForEvent('download');
  await page
    .getByRole('button', {
      name: /^(Diagramm als Bild herunterladen|Download chart as image)$/,
    })
    .click();
  expect((await download).suggestedFilename()).toBe('balken.png');

  const call = {
    name: 'line_chart',
    arguments: { chartTitle: 'Linie', ...VALUES },
  };
  await sendMessage(page, `E2E call tool: ${JSON.stringify(call)}`);
  await expect(chart(page, 'Linie')).toBeVisible();
  // The mock model answers with the call's result, so the call went through.
  await expect(page.getByTestId('assistant-message').last()).toContainText(
    'tool-result::Tool has been displayed successfully',
  );

  await sendMessage(page, `E2E answer with:\n${VISUAL}`);
  await expect(chart(page, 'Verlauf')).toBeVisible();

  await page.reload();
  for (const name of ['Balken', 'Linie', 'Verlauf']) {
    await expect(chart(page, name)).toBeVisible();
  }
});

test('a new chat offers no chart tools, but files and maps', async ({
  api,
}) => {
  const threadId = await createChat(api);
  const loadGroup = {
    name: 'load_tools',
    arguments: { groups: ['files_charts_map'] },
  };

  const before = await reportToolGroups(api, threadId);
  expect(before.groups).toContain('files_charts_map');
  await chat(api, threadId, `E2E call tool: ${JSON.stringify(loadGroup)}`);
  const { tools } = await reportToolGroups(api, threadId);

  expect(tools).toEqual(expect.arrayContaining(['create_file', 'map']));
  for (const tool of CHART_TOOLS) expect(tools).not.toContain(tool);
});
