import { handOffSessionToExcel } from '../../src/clients/api/session-tokens.client';
import {
  stubOfficeHost,
  type OfficeStubWindow,
} from '../../src/clients/office-host-stub';
import { config } from '../../src/config';
import { createUser } from '../../src/factories/user.factory';
import { expect, test } from '../../src/fixtures/test';
import {
  answerOfficeDialog,
  officeDialogMessage,
  requestedOfficeDialogUrl,
  submitOfficeDialogPasswordLogin,
} from '../../src/flows/office-addin.flow';
import { sendMessage } from '../../src/flows/chat.flow';

const REFRESH_TOKEN_KEY = 'ayunis.excel.refreshToken';
const TASK_PANE_URL = new URL('/excel/taskpane.html', config.apiURL).href;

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
  api,
}) => {
  await stubOfficeHost(page, { host: 'Excel' });
  await page.goto(TASK_PANE_URL);
  await expect(page.getByTestId('excel-pane-signed-out')).toBeVisible();

  const { refreshToken } = await handOffSessionToExcel(api);
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key, value),
    [REFRESH_TOKEN_KEY, refreshToken] as const,
  );
  await page.reload();

  await expect(page.getByTestId('excel-pane-signed-in')).toBeVisible();
  await expect(page.getByTestId('excel-new-chat')).toBeVisible();
  await expect(page.getByTestId('excel-workbook-target')).toContainText(
    'Target: current workbook',
  );
  await expect(page.getByTestId('chat-input')).toBeVisible();

  const chatInput = page.getByTestId('chat-input').getByRole('textbox');
  await chatInput.fill('draft that must not return');
  await page.getByRole('button', { name: 'History' }).click();
  await page.getByRole('button', { name: 'New chat', exact: true }).click();
  await expect(page.getByTestId('chat-input').getByRole('textbox')).toHaveValue(
    '',
  );
  await page.getByRole('button', { name: 'History' }).click();
  await expect(
    page.getByRole('button', { name: 'New chat', exact: true }),
  ).toBeEnabled();
});

test('reads the selected range, continues the run, and keeps the result after navigation', async ({
  page,
  api,
}) => {
  await stubOfficeHost(page, {
    host: 'Excel',
    excelRange: {
      address: 'Overview!A1:B2',
      worksheetName: 'Overview',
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
  const { refreshToken } = await handOffSessionToExcel(api);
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

  await page.getByRole('button', { name: 'History' }).click();
  await page.getByTestId('chat-card').click();
  await expect(page.getByTestId('assistant-message').last()).toContainText(
    'excel-summary::Overview!A1:B2::4 cells',
  );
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
