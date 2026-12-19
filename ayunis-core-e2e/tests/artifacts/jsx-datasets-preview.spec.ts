import type { Page } from '@playwright/test';
import { generatedApi } from '../../src/clients/api/generated-api';
import { callToolInThread } from '../../src/clients/api/runs.client';
import {
  createArtifactWithTool,
  createChat,
} from '../../src/factories/artifact.factory';
import { test, expect } from '../../src/fixtures/test';

const DASHBOARD_SOURCE = `import { DataState, useData } from "@ayunis/ui";

export default function App() {
  const budget = useData("haushalt");
  const goals = useData("ziele");
  const total = budget.rows.find((row) => row.Posten === "Summe")?.Betrag;
  return (
    <div className="space-y-4 p-4">
      <DataState data={budget}><p data-testid="budget-total">{"total:" + total}</p></DataState>
      <DataState data={goals}><p data-testid="goal">{"goal:" + goals.rows[0]?.Ziel}</p></DataState>
    </div>
  );
}`;

function budgetRows(personal: number) {
  return [
    ['Personal', personal],
    ['Sachkosten', 300],
    ['Summe', '=SUM(B2:B3)'],
  ];
}

function sandbox(page: Page) {
  return page
    .getByTestId('jsx-artifact-preview')
    .contentFrame()
    .getByTestId('jsx-artifact-sandbox')
    .contentFrame();
}

/** Leaves the dashboard for the artifact list and opens it again, in the same app session. */
async function reopen(page: Page, dashboardId: string): Promise<void> {
  await page.getByTestId('artifact-side-panel-back').click();
  await page.getByTestId(`artifact-list-item-${dashboardId}`).click();
}

test('shows a dashboard its bound data, the current values of a linked spreadsheet, and a placeholder once the link is gone', async ({
  page,
  api,
}) => {
  test.setTimeout(120_000);
  const spreadsheetChat = await createChat(api);
  const spreadsheetId = await createArtifactWithTool(
    api,
    spreadsheetChat,
    'create_spreadsheet',
    { title: 'Haushalt', columns: ['Posten', 'Betrag'], rows: budgetRows(1200) },
  );
  const dashboardChat = await createChat(api);
  const dashboardId = await createArtifactWithTool(
    api,
    dashboardChat,
    'create_jsx',
    {
      title: 'Haushalt',
      content: DASHBOARD_SOURCE,
      datasets: [
        { name: 'haushalt', spreadsheet_artifact_id: spreadsheetId },
        { name: 'ziele', columns: ['Kennzahl', 'Ziel'], rows: [['Minuten', 15]] },
      ],
    },
  );

  await page.goto(`/chats/${dashboardChat}?artifactId=${dashboardId}`);
  await expect(sandbox(page).getByTestId('budget-total')).toHaveText(
    'total:1500',
  );
  await expect(sandbox(page).getByTestId('goal')).toHaveText('goal:15');
  await expect(page.getByTestId('jsx-artifact-export-png')).toBeEnabled();

  await callToolInThread(api, spreadsheetChat, 'update_spreadsheet', {
    artifact_id: spreadsheetId,
    expected_version: 1,
    columns: ['Posten', 'Betrag'],
    rows: budgetRows(2000),
  });
  await reopen(page, dashboardId);
  await expect(sandbox(page).getByTestId('budget-total')).toHaveText(
    'total:2300',
  );

  await generatedApi.threadsControllerDelete(spreadsheetChat, { api });
  await reopen(page, dashboardId);
  await expect(sandbox(page).getByTestId('jsx-data-unavailable')).toHaveCount(1);
  await expect(sandbox(page).getByTestId('budget-total')).toHaveCount(0);
  await expect(sandbox(page).getByTestId('goal')).toHaveText('goal:15');
});
