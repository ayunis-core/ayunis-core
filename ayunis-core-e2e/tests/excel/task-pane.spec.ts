import assert from 'node:assert/strict';
import { request, type Page } from '@playwright/test';
import { login } from '../../src/clients/api/auth.client';
import {
  handOffSession,
  listThreadIdsForAccessToken,
  routeDenialWithBearer,
  withPaneApi,
  type OfficeSessionClient,
} from '../../src/clients/api/session-tokens.client';
import { generatedApi } from '../../src/clients/api/generated-api';
import { getEffectiveDefaultModel } from '../../src/clients/api/models.client';
import {
  createEmptyThread,
  getThread,
} from '../../src/clients/api/threads.client';
import type { GetThreadResponseDto } from '../../src/clients/generated/ayunisCoreAPI.schemas';
import {
  stubOfficeHost,
  type OfficeStubWindow,
} from '../../src/clients/office-host-stub';
import { config } from '../../src/config';
import {
  createMemberSession,
  createUser,
} from '../../src/factories/user.factory';
import type { OrgAdmin } from '../../src/factories/org.factory';
import { expect, test } from '../../src/fixtures/test';
import {
  answerOfficeDialog,
  officeDialogMessage,
  requestedOfficeDialogUrl,
  submitOfficeDialogPasswordLogin,
} from '../../src/flows/office-addin.flow';
import { sendMessage } from '../../src/flows/chat.flow';
import { delayThreadCreate } from '../../src/flows/delayed-thread-create';

const REFRESH_TOKEN_KEY = 'ayunis.excel.refreshToken';
const TASK_PANE_URL =
  process.env.E2E_EXCEL_TASK_PANE_URL ??
  new URL('/excel/taskpane.html', config.apiURL).href;
const ARTIFACT_ID_PATTERN =
  /Artifact ID:\s*([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;

async function handOffFreshAdminSession(
  admin: OrgAdmin,
  client: OfficeSessionClient,
) {
  const api = await request.newContext({
    baseURL: config.apiURL,
    storageState: { cookies: [], origins: [] },
  });
  try {
    await login(api, admin.email, admin.password);
    return await handOffSession(api, client);
  } finally {
    await api.dispose();
  }
}

function createdSpreadsheetArtifactId(thread: GetThreadResponseDto): string {
  for (const message of thread.messages) {
    if (message.role !== 'tool') continue;
    for (const content of message.content) {
      if (
        content.type !== 'tool_result' ||
        content.toolName !== 'create_spreadsheet'
      ) {
        continue;
      }
      const artifactId = content.result.match(ARTIFACT_ID_PATTERN)?.[1];
      if (artifactId) return artifactId;
    }
  }
  throw new Error('create_spreadsheet result did not contain an artifact ID');
}

test.use({ storageState: { cookies: [], origins: [] } });

test('signs in through the Excel dialog and renders the shared chat', async ({
  page,
  browser,
  api,
  mail,
}) => {
  const user = await createUser(api, mail, `excel-pane-${Date.now()}`);
  await stubOfficeHost(page, { host: 'Excel' });
  await page.goto(TASK_PANE_URL);
  await expect(page.getByTestId('excel-pane-signed-out')).toBeVisible();

  await page.getByTestId('excel-pane-sign-in').click();
  const dialogUrl = await requestedOfficeDialogUrl(page);
  expect(new URL(dialogUrl).pathname).toBe('/excel/login');

  const dialogContext = await browser.newContext();
  try {
    await stubOfficeHost(dialogContext, { host: 'Excel' });
    const dialog = await dialogContext.newPage();
    await dialog.goto(dialogUrl);
    await submitOfficeDialogPasswordLogin(dialog, user.email, user.password);
    await answerOfficeDialog(
      page,
      await officeDialogMessage(dialog, /\/excel\/dialog\.html/),
    );
  } finally {
    await dialogContext.close();
  }

  await expect(page.getByTestId('excel-pane-signed-in')).toBeVisible();
  await expect(page.getByTestId('excel-new-chat')).toBeVisible();
  await expect(page.getByTestId('chat-input')).toBeVisible();
});

test('restores an Excel session and renders the package new-chat screen', async ({
  page,
  org,
}) => {
  await stubOfficeHost(page, { host: 'Excel' });
  await page.goto(TASK_PANE_URL);
  await expect(page.getByTestId('excel-pane-signed-out')).toBeVisible();

  const { refreshToken } = await handOffFreshAdminSession(org.admin, 'excel');
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key, value),
    [REFRESH_TOKEN_KEY, refreshToken] as const,
  );
  await page.reload();

  await expect(page.getByTestId('excel-pane-signed-in')).toBeVisible();
  await expect(page.getByTestId('excel-new-chat')).toBeVisible();
  await expect(page.getByTestId('chat-input')).toBeVisible();

  const chatInput = page.getByTestId('chat-input').getByRole('textbox');
  const backToStart = page.getByRole('button', { name: 'Back to start' });
  await expect(page.getByRole('button', { name: /^new chat$/i })).toHaveCount(
    0,
  );
  await chatInput.fill('draft that returns from the history');
  await page.getByTestId('embedded-history').click();
  await backToStart.click();
  await expect(page.getByTestId('chat-input').getByRole('textbox')).toHaveValue(
    'draft that returns from the history',
  );
  await page.getByTestId('embedded-history').click();
  await expect(backToStart).toBeEnabled();
});

test('opening History cancels a pending Excel chat start and keeps History selected', async ({
  page,
  org,
}) => {
  await stubOfficeHost(page, { host: 'Excel' });
  await page.goto(TASK_PANE_URL);
  const { refreshToken } = await handOffFreshAdminSession(org.admin, 'excel');
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [
    REFRESH_TOKEN_KEY,
    refreshToken,
  ] as const);
  await page.reload();

  const create = await delayThreadCreate(page);
  const pending = create.started();
  const cancelled = create.cancelled();
  try {
    await sendMessage(page, 'Leave during this chat start');
    await pending;
    await page.getByTestId('embedded-history').click();
    await cancelled;
    await expect(
      page.getByRole('button', { name: 'Back to start' }),
    ).toBeVisible();
    await expect(page.getByTestId('chat-input')).toHaveCount(0);
  } finally {
    create.release();
  }
});

test('a late Excel history deletion keeps the newly opened chat and its draft', async ({
  api,
  page,
  org,
}) => {
  const { accessToken, refreshToken } = await handOffFreshAdminSession(
    org.admin,
    'excel',
  );
  const deletedTitle = 'Old workbook analysis';
  const openTitle = 'Current workbook analysis';
  const model = await getEffectiveDefaultModel(api);
  assert(model, 'No default model is configured');
  const [deletedThread] = await withPaneApi(accessToken, async (paneApi) => {
    return Promise.all(
      [deletedTitle, openTitle].map(async (title) => {
        const thread = await createEmptyThread(paneApi, model.id);
        await generatedApi.threadsControllerUpdateTitle(
          thread.id,
          { title },
          { api: paneApi },
        );
        return thread;
      }),
    );
  });
  await stubOfficeHost(page, { host: 'Excel' });
  await page.goto(TASK_PANE_URL);
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [
    REFRESH_TOKEN_KEY,
    refreshToken,
  ] as const);
  await page.reload();

  const deletePath = `/api/threads/${deletedThread.id}`;
  let finishDeletion!: () => void;
  const deletionCanFinish = new Promise<void>((resolve) => {
    finishDeletion = resolve;
  });
  await page.route(`**${deletePath}`, async (route) => {
    if (route.request().method() === 'DELETE') await deletionCanFinish;
    await route.continue();
  });

  await page.getByTestId('embedded-history').click();
  const oldChat = page.getByTestId('chat-card').filter({
    has: page.getByRole('link', { name: deletedTitle, exact: true }),
  });
  try {
    await oldChat.getByRole('button', { name: 'Delete Chat' }).click();
    const deletionStarted = page.waitForRequest(
      (request) =>
        request.method() === 'DELETE' &&
        new URL(request.url()).pathname === deletePath,
    );
    await page.getByTestId('confirmation-confirm').click();
    await deletionStarted;
    await page.getByRole('link', { name: openTitle, exact: true }).click();
    const draft = page.getByTestId('chat-input').getByRole('textbox');
    await draft.fill('Keep this unfinished message');

    finishDeletion();
    await expect(
      page.getByRole('listitem').filter({ hasText: 'Chat deleted successfully!' }),
    ).toBeVisible();
    await expect(draft).toHaveValue('Keep this unfinished message');
    await expect(page.getByTestId('excel-conversation')).toBeVisible();
  } finally {
    finishDeletion();
  }
});

test('reads the selected range, continues the run, and keeps the result after navigation', async ({
  page,
  org,
}) => {
  await stubOfficeHost(page, {
    host: 'Excel',
    excelRange: {
      address: 'Overview!A1:B2',
      worksheetName: 'Overview',
      rowIndex: 0,
      columnIndex: 0,
      values: [
        ['Department', 'Total'],
        ['Planning', 42],
      ],
      formulas: [
        ['Department', 'Total'],
        ['Planning', '=SUM(B2:B2)'],
      ],
      text: [
        ['Department', 'Total'],
        ['Planning', '42'],
      ],
      valueTypes: [
        ['String', 'String'],
        ['String', 'Double'],
      ],
    },
  });
  await page.goto(TASK_PANE_URL);
  const { refreshToken } = await handOffFreshAdminSession(org.admin, 'excel');
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key, value),
    [REFRESH_TOKEN_KEY, refreshToken] as const,
  );
  await page.reload();

  await sendMessage(page, 'Summarize the selected Excel range.');
  await expect(page.getByTestId('assistant-message').last()).toContainText(
    'excel-summary::Overview!A1:B2::4 cells',
  );

  const calls = await page.evaluate(
    () => (window as unknown as OfficeStubWindow).__officeStub.calls,
  );
  expect(calls.map(({ method }) => method)).toEqual([
    'excel.getSelectedRange',
    'excel.range.load',
    'excel.worksheet.load',
    'excel.sync',
    'excel.range.load',
    'excel.sync',
  ]);

  const newChat = page.getByRole('button', { name: /^new chat$/i });
  await expect(newChat).toHaveCount(1);
  await newChat.click();
  await page.getByTestId('embedded-history').click();
  await page.getByTestId('chat-card').click();
  await expect(page.getByTestId('assistant-message').last()).toContainText(
    'excel-summary::Overview!A1:B2::4 cells',
  );
  await expect(newChat).toHaveCount(1);
  await newChat.click();
  await expect(page.getByTestId('excel-new-chat')).toBeVisible();
});

async function openTransformProposal(
  page: Page,
  admin: OrgAdmin,
  firstDepartment: string,
  firstApproved = true,
  tableName?: string,
) {
  const columns = [
    'Department',
    'Total',
    'Approved',
    'Text',
    'Check',
    'Office',
    'Region',
    'Priority',
  ];
  const sourceFormulas = [
    columns,
    [firstDepartment, 42, firstApproved, 'TRUE', '=C2', 'HQ', 'North', 'High'],
    ['Building', 18, false, '01067', '=C3', 'Branch', 'South', 'Low'],
  ];
  const values = sourceFormulas.map((row, index) =>
    index === 0
      ? row
      : row.map((cell, column) =>
          column === 4 ? index === 1 && firstApproved : cell,
        ),
  );
  const sourceTypes = [
    'String',
    'Double',
    'Boolean',
    'String',
    'Boolean',
    'String',
    'String',
    'String',
  ];
  await stubOfficeHost(page, {
    host: 'Excel',
    excelRange: {
      address: 'Overview!A1:H3',
      worksheetName: 'Overview',
      rowIndex: 0,
      columnIndex: 0,
      tableName,
      values,
      formulas: sourceFormulas,
      text: values.map((row) => row.map(String)),
      valueTypes: [columns.map(() => 'String'), sourceTypes, sourceTypes],
    },
  });
  await page.goto(TASK_PANE_URL);
  const pane = await handOffFreshAdminSession(admin, 'excel');
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key, value),
    [REFRESH_TOKEN_KEY, pane.refreshToken] as const,
  );
  await page.reload();

  await sendMessage(
    page,
    tableName
      ? `Add a Category column to the ${tableName} Excel table.`
      : 'Categorize the selected Excel range.',
  );
  const proposal = page.getByTestId('excel-spreadsheet-proposal');
  await expect(
    proposal.getByRole('cell', { name: 'FALSE', exact: true }),
  ).toBeVisible();
  await proposal.getByTestId('excel-proposal-transform-source').click();
  return { proposal, sourceFormulas };
}

const categoryFormula = '=IF(B2>40,"Administration","Operations")';

test('previews the ninth column of a named table and preserves existing cells during Apply', async ({
  page,
  org,
}) => {
  await page.setViewportSize({ width: 360, height: 720 });
  const { proposal, sourceFormulas } = await openTransformProposal(
    page,
    org.admin,
    'Planning',
    true,
    'ServiceRequests',
  );
  const confirmation = page.getByTestId('excel-proposal-confirmation');
  await expect(confirmation).toContainText('Overview!A1:I3');
  await expect(confirmation).toContainText('Category');
  await expect(confirmation).not.toContainText('Approved');
  await expect(confirmation).not.toContainText('Check');
  const changes = confirmation.getByRole('table', { name: 'Proposed changes' });
  await expect(
    changes.getByRole('cell', { name: 'I2', exact: true }),
  ).toBeVisible();
  await expect(
    changes.getByRole('cell', { name: categoryFormula, exact: true }),
  ).toBeVisible();
  await expect(
    changes.getByRole('cell', { name: 'Operations', exact: true }),
  ).toBeVisible();
  expect(
    await changes.evaluate(
      (table) => table.getBoundingClientRect().right <= window.innerWidth,
    ),
  ).toBe(true);
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await page.getByTestId('excel-proposal-confirm').click();
  await expect(proposal.getByTestId('excel-proposal-result')).toContainText(
    'Overview!A1:I3',
  );

  const writeCalls = await page.evaluate(() =>
    (window as unknown as OfficeStubWindow).__officeStub.calls.filter(
      ({ method }) =>
        method.endsWith('.set') ||
        method === 'excel.range.select' ||
        method === 'excel.table.resize',
    ),
  );
  const untouched = Array<null>(8).fill(null);
  expect(writeCalls).toEqual([
    {
      method: 'excel.table.resize',
      args: ['Overview!A1:I3'],
    },
    {
      method: 'excel.range.formulas.set',
      args: [
        'Overview',
        'A1:I3',
        [
          [...untouched, "'Category"],
          [...untouched, categoryFormula],
          [...untouched, "'Operations"],
        ],
      ],
    },
    {
      method: 'excel.range.select',
      args: ['Overview', 'A1:I3'],
    },
  ]);
  const cells = await page.evaluate(() =>
    (window as unknown as OfficeStubWindow).__officeStub.getExcelFormulas(
      'Overview',
      'A1:I3',
    ),
  );
  const newColumn = ['Category', categoryFormula, 'Operations'];
  expect(cells).toEqual(
    sourceFormulas.map((row, index) => [...row, newColumn[index]]),
  );
});

test('applies one cell edit to a plain range and retains headings and data rows', async ({
  page,
  org,
}) => {
  const worksheetName = 'Overview';
  const address = 'D5:G8';
  const source = [
    ['Department', 'Total', 'Approved', 'Forecast'],
    ['Planning', 42, true, '=E6*2'],
    ['Building', 18, false, '=E7*2'],
    ['Parks', 7, true, '=E8*2'],
  ];
  const values = source.map((row, index) =>
    index === 0 ? row : [...row.slice(0, 3), Number(row[1]) * 2],
  );
  await stubOfficeHost(page, {
    host: 'Excel',
    excelRange: {
      address: `${worksheetName}!${address}`,
      worksheetName,
      rowIndex: 4,
      columnIndex: 3,
      values,
      formulas: source,
      text: values.map((row) => row.map(String)),
      valueTypes: [
        ['String', 'String', 'String', 'String'],
        ...source.slice(1).map(() => ['String', 'Double', 'Boolean', 'Double']),
      ],
    },
  });
  await page.goto(TASK_PANE_URL);
  const { refreshToken } = await handOffFreshAdminSession(org.admin, 'excel');
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key, value),
    [REFRESH_TOKEN_KEY, refreshToken] as const,
  );
  await page.reload();
  await sendMessage(
    page,
    'Rename Planning to Infrastructure in Overview!D5:G8.',
  );

  const proposal = page.getByTestId('excel-spreadsheet-proposal');
  await expect(proposal).toContainText('3 rows × 4 columns');
  await proposal.getByTestId('excel-proposal-transform-source').click();
  const confirmation = proposal.getByTestId('excel-proposal-confirmation');
  await expect(confirmation).toContainText(`${worksheetName}!${address}`);
  const changes = confirmation.getByRole('table', { name: 'Proposed changes' });
  await expect(changes.getByRole('row')).toHaveCount(2);
  await expect(
    changes.getByRole('cell', { name: 'D6', exact: true }),
  ).toBeVisible();
  await expect(
    changes.getByRole('cell', { name: 'Infrastructure', exact: true }),
  ).toBeVisible();

  await proposal.getByTestId('excel-proposal-confirm').click();
  await expect(proposal.getByTestId('excel-proposal-result')).toContainText(
    `${worksheetName}!${address}`,
  );
  const { cells, writes } = await page.evaluate(
    ({ worksheetName, address }) => {
      const stub = (window as unknown as OfficeStubWindow).__officeStub;
      return {
        cells: stub.getExcelFormulas(worksheetName, address),
        writes: stub.calls.filter(
          ({ method }) =>
            method.endsWith('.set') || method === 'excel.table.resize',
        ),
      };
    },
    { worksheetName, address },
  );
  expect(cells).toEqual([
    source[0],
    ['Infrastructure', ...source[1].slice(1)],
    source[2],
    source[3],
  ]);
  const untouched = [null, null, null, null];
  expect(writes).toEqual([
    {
      method: 'excel.range.formulas.set',
      args: [
        worksheetName,
        address,
        [
          untouched,
          ["'Infrastructure", null, null, null],
          untouched,
          untouched,
        ],
      ],
    },
  ]);
});

test('writes a proposed worksheet edit only after the user reviews and applies it', async ({
  page,
  org,
}) => {
  const worksheetName = 'Overview';
  const source = [
    ['Department', 'Total', 'Approved', 'Forecast'],
    ['Planning', 42, true, '=E6*2'],
    ['Building', 18, false, '=E7*2'],
  ];
  const values = source.map((row, index) =>
    index === 0 ? row : [...row.slice(0, 3), Number(row[1]) * 2],
  );
  await stubOfficeHost(page, {
    host: 'Excel',
    excelRange: {
      address: `${worksheetName}!D5:G7`,
      worksheetName,
      rowIndex: 4,
      columnIndex: 3,
      values,
      formulas: source,
      text: values.map((row) => row.map(String)),
      valueTypes: [
        ['String', 'String', 'String', 'String'],
        ...source.slice(1).map(() => ['String', 'Double', 'Boolean', 'Double']),
      ],
    },
  });
  await page.goto(TASK_PANE_URL);
  const { refreshToken } = await handOffFreshAdminSession(org.admin, 'excel');
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key, value),
    [REFRESH_TOKEN_KEY, refreshToken] as const,
  );
  await page.reload();
  await sendMessage(page, 'Tidy up the Overview worksheet in Excel.');

  const card = page.getByTestId('excel-worksheet-edit');
  await card.getByTestId('excel-worksheet-edit-review').click();
  const changes = card
    .getByTestId('excel-worksheet-edit-confirmation')
    .getByRole('table', { name: 'Changed cells' });
  await expect(changes.getByRole('row')).toHaveCount(3);
  await expect(
    changes.getByRole('cell', { name: 'Infrastructure', exact: true }),
  ).toBeVisible();
  const writesOf = () =>
    page.evaluate(() =>
      (window as unknown as OfficeStubWindow).__officeStub.calls.filter(
        ({ method }) => method.endsWith('.set'),
      ),
    );
  expect(await writesOf()).toEqual([]);

  await card.getByTestId('excel-worksheet-edit-apply').click();
  await expect(card.getByTestId('excel-worksheet-edit-result')).toContainText(
    'Overview 2026',
  );
  const { cells, widths } = await page.evaluate(() => {
    const stub = (window as unknown as OfficeStubWindow).__officeStub;
    return {
      cells: stub.getExcelFormulas('Overview', 'D6:E6'),
      widths: [3, 4, 5].map((column) =>
        stub.getExcelColumnWidth('Overview', column),
      ),
    };
  });
  expect(cells).toEqual([['Infrastructure', 43]]);
  expect(widths).toEqual([96, 96, 48]);
  expect(await writesOf()).toEqual([
    {
      method: 'excel.range.formulas.set',
      args: [worksheetName, 'D6:E6', [["'Infrastructure", 43]]],
    },
    {
      method: 'excel.range.columnWidth.set',
      args: [worksheetName, `${worksheetName}!D1:E1`, 96],
    },
    {
      method: 'excel.worksheet.name.set',
      args: [worksheetName, 'Overview 2026'],
    },
  ]);
});

test('deletes a worksheet only after the user reviews and confirms it', async ({
  page,
  org,
}) => {
  await stubOfficeHost(page, {
    host: 'Excel',
    excelWorksheetNames: ['Overview', 'Archive'],
  });
  await page.goto(TASK_PANE_URL);
  const { refreshToken } = await handOffFreshAdminSession(org.admin, 'excel');
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key, value),
    [REFRESH_TOKEN_KEY, refreshToken] as const,
  );
  await page.reload();
  await sendMessage(page, 'Delete the Archive worksheet in Excel.');

  const card = page.getByTestId('excel-worksheet-delete');
  await card.getByTestId('excel-worksheet-delete-review').click();
  await expect(
    card.getByTestId('excel-worksheet-delete-confirmation'),
  ).toBeVisible();
  const deletions = () =>
    page.evaluate(() =>
      (window as unknown as OfficeStubWindow).__officeStub.calls.filter(
        ({ method }) => method === 'excel.worksheet.delete',
      ),
    );
  expect(await deletions()).toEqual([]);

  await card.getByTestId('excel-worksheet-delete-apply').click();
  await expect(card.getByTestId('excel-worksheet-delete-result')).toContainText(
    'Archive',
  );
  expect(await deletions()).toEqual([
    { method: 'excel.worksheet.delete', args: ['Archive'] },
  ]);
});

test('restores mixed cell types and clears expansion cells after a failed guarded Apply', async ({
  page,
  org,
}) => {
  const { proposal, sourceFormulas } = await openTransformProposal(
    page,
    org.admin,
    '01067',
    false,
  );
  await expect(page.getByTestId('excel-proposal-confirmation')).toBeVisible();
  await page.evaluate(() =>
    (window as unknown as OfficeStubWindow).__officeStub.failNextExcelWrite(),
  );
  await page.getByTestId('excel-proposal-confirm').click();
  await expect(proposal.getByTestId('excel-proposal-result')).toContainText(
    "Excel couldn't finish",
  );
  const { cells, valueWrites } = await page.evaluate(() => {
    const stub = (window as unknown as OfficeStubWindow).__officeStub;
    return {
      cells: stub.getExcelFormulas('Overview', 'A1:I3'),
      valueWrites: stub.calls
        .filter(({ method }) => method === 'excel.range.values.set')
        .map(({ args }) => args[2]),
    };
  });
  expect(cells).toEqual(sourceFormulas.map((row) => [...row, '']));
  const untouched = Array<null>(9).fill(null);
  expect(valueWrites).toEqual(
    [true, false].map((approved) => [
      untouched,
      [null, null, approved, ...untouched.slice(3)],
      untouched,
    ]),
  );
});

test('refuses a guarded transformation when the source changes after preview', async ({
  page,
  org,
}) => {
  const { proposal } = await openTransformProposal(page, org.admin, 'Planning');
  await expect(page.getByTestId('excel-proposal-confirmation')).toBeVisible();
  await page.evaluate(() =>
    (window as unknown as OfficeStubWindow).__officeStub.setExcelRangeCell(
      1,
      1,
      43,
    ),
  );
  await page.getByTestId('excel-proposal-confirm').click();

  await expect(proposal.getByTestId('excel-proposal-result')).toContainText(
    'changed after Ayunis Core read it',
  );
  const writes = await page.evaluate(() =>
    (window as unknown as OfficeStubWindow).__officeStub.calls.filter(
      ({ method }) => method.endsWith('.set'),
    ),
  );
  expect(writes).toEqual([]);
});

test('rebases formulas when inserting a spreadsheet at the selected cell', async ({
  page,
  org,
}) => {
  await stubOfficeHost(page, {
    host: 'Excel',
    excelRange: {
      address: 'Overview!D4',
      worksheetName: 'Overview',
      rowIndex: 3,
      columnIndex: 3,
      values: [[null]],
      formulas: [[null]],
      text: [['']],
      valueTypes: [['Empty']],
    },
  });
  await page.goto(TASK_PANE_URL);
  const pane = await handOffFreshAdminSession(org.admin, 'excel');
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key, value),
    [REFRESH_TOKEN_KEY, pane.refreshToken] as const,
  );
  await page.reload();

  await sendMessage(page, 'Create a spreadsheet proposal in Excel.');
  const proposal = page.getByTestId('excel-spreadsheet-proposal');
  await proposal.getByTestId('excel-proposal-insert-selection').click();
  await expect(page.getByTestId('excel-proposal-target')).toContainText(
    'Overview!D4:F6',
  );
  await page.getByTestId('excel-proposal-confirm').click();
  await expect(proposal.getByTestId('excel-proposal-result')).toContainText(
    'Overview!D4:F6',
  );

  const writeCalls = await page.evaluate(
    () =>
      (window as unknown as OfficeStubWindow).__officeStub.calls.filter(
        ({ method }) =>
          method.endsWith('.set') ||
          method === 'excel.tables.add' ||
          method === 'excel.range.select',
      ),
  );
  expect(writeCalls).toEqual([
    {
      method: 'excel.range.values.set',
      args: ['Overview', 'D4:F4', [["'Department", "'Total", "'Forecast"]]],
    },
    {
      method: 'excel.range.formulas.set',
      args: [
        'Overview',
        'D5:F6',
        [
          ['Planning', 42, '=E5*2'],
          ['Building', 18, '=E6*2'],
        ],
      ],
    },
    {
      method: 'excel.tables.add',
      args: ['Overview', 'Overview!D4:F6', true],
    },
    {
      method: 'excel.range.select',
      args: ['Overview', 'D4:F6'],
    },
  ]);
});

test('previews and explicitly applies a spreadsheet to a new worksheet', async ({
  page,
  api,
  mail,
  org,
}) => {
  await stubOfficeHost(page, {
    host: 'Excel',
    excelWorksheetNames: ['Overview', 'Department overview'],
  });
  await page.goto(TASK_PANE_URL);
  const pane = await handOffFreshAdminSession(org.admin, 'excel');
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key, value),
    [REFRESH_TOKEN_KEY, pane.refreshToken] as const,
  );
  await page.reload();

  await sendMessage(page, 'Create a spreadsheet proposal in Excel.');

  const proposal = page.getByTestId('excel-spreadsheet-proposal');
  await expect(proposal).toBeVisible();
  await expect(proposal).toContainText('Department overview');
  await expect(
    proposal.getByRole('button', { name: 'Apply to new worksheet' }),
  ).toBeVisible();
  await expect(
    proposal.getByRole('button', { name: 'Insert at current selection' }),
  ).toBeVisible();
  await expect(proposal).toContainText('2 rows × 3 columns');
  await expect(proposal).toContainText('Includes formulas');
  await expect(proposal.getByRole('cell', { name: '=B2*2' })).toBeVisible();
  await expect(proposal).toContainText(
    'Nothing is written to the workbook until you confirm.',
  );

  const calls = await page.evaluate(
    () => (window as unknown as OfficeStubWindow).__officeStub.calls,
  );
  expect(calls).toEqual([]);

  await proposal.getByTestId('excel-proposal-apply').click();
  await expect(page.getByTestId('excel-proposal-confirmation')).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect(
    await page.evaluate(
      () => (window as unknown as OfficeStubWindow).__officeStub.calls,
    ),
  ).toEqual([]);
  await page.getByTestId('excel-proposal-confirm').click();
  await expect(proposal.getByTestId('excel-proposal-result')).toContainText(
    'Department overview (2)',
  );

  const writeCalls = await page.evaluate(
    () => (window as unknown as OfficeStubWindow).__officeStub.calls,
  );
  expect(writeCalls).toEqual([
    { method: 'excel.worksheets.load', args: ['items/name'] },
    { method: 'excel.sync', args: [] },
    { method: 'excel.worksheets.add', args: ['Department overview (2)'] },
    { method: 'excel.sync', args: [] },
    {
      method: 'excel.range.values.set',
      args: [
        'Department overview (2)',
        'A1:C1',
        [["'Department", "'Total", "'Forecast"]],
      ],
    },
    { method: 'excel.sync', args: [] },
    {
      method: 'excel.range.formulas.set',
      args: [
        'Department overview (2)',
        'A2:C3',
        [
          ['Planning', 42, '=B2*2'],
          ['Building', 18, '=B3*2'],
        ],
      ],
    },
    { method: 'excel.sync', args: [] },
    {
      method: 'excel.tables.add',
      args: ['Department overview (2)', 'A1:C3', true],
    },
    { method: 'excel.sync', args: [] },
    {
      method: 'excel.range.autofitColumns',
      args: ['Department overview (2)', 'A1:C3'],
    },
    {
      method: 'excel.worksheet.activate',
      args: ['Department overview (2)'],
    },
    {
      method: 'excel.range.select',
      args: ['Department overview (2)', 'A1:C3'],
    },
    { method: 'excel.sync', args: [] },
    { method: 'excel.sync', args: [] },
  ]);

  const [threadId] = await listThreadIdsForAccessToken(pane.accessToken);
  expect(threadId).toBeDefined();
  const thread = await withPaneApi(pane.accessToken, (paneApi) =>
    getThread(paneApi, threadId ?? ''),
  );
  const artifactId = createdSpreadsheetArtifactId(thread);
  expect(
    await routeDenialWithBearer(pane.accessToken, {
      method: 'GET',
      path: `/artifacts/thread/${threadId}`,
    }),
  ).toEqual({ status: 403, code: 'CLIENT_NOT_ALLOWED' });

  const outlook = await handOffFreshAdminSession(org.admin, 'outlook');
  expect(
    await routeDenialWithBearer(outlook.accessToken, {
      method: 'GET',
      path: `/artifacts/${artifactId}`,
    }),
  ).toEqual({ status: 403, code: 'CLIENT_NOT_ALLOWED' });

  await withPaneApi(pane.accessToken, async (paneApi) => {
    const response = await paneApi.get(`/api/artifacts/${artifactId}`);
    expect(response.status()).toBe(200);
  });

  const member = await createMemberSession(
    api,
    mail,
    `excel-artifact-scope-${Date.now()}`,
  );
  try {
    const memberPane = await handOffSession(member.api, 'excel');
    expect(
      await routeDenialWithBearer(memberPane.accessToken, {
        method: 'GET',
        path: `/artifacts/${artifactId}`,
      }),
    ).toMatchObject({ status: 404 });
  } finally {
    await member.api.dispose();
  }
});

test('shows an actionable state when the Excel API requirement is missing', async ({
  page,
}) => {
  await stubOfficeHost(page, { host: 'Excel', excelApiSupported: false });
  await page.goto(TASK_PANE_URL);

  await expect(page.getByRole('alert')).toContainText(
    "doesn't support the required workbook APIs",
  );
  await expect(page.getByTestId('excel-pane-signed-out')).toHaveCount(0);
});
