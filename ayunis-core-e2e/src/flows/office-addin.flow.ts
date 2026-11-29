import type { Page } from '@playwright/test';
import { expect } from '../fixtures/test';
import type { OfficeStubWindow } from '../clients/office-host-stub';

export async function submitOfficeDialogPasswordLogin(
  dialog: Page,
  email: string,
  password: string,
): Promise<void> {
  await dialog.getByTestId('email').fill(email);
  await dialog.getByTestId('login-continue').click();
  await dialog.getByTestId('password').fill(password);
  await dialog.getByTestId('submit').click();
}

/** Waits for an Office dialog handoff page and returns what it sent the pane. */
export async function officeDialogMessage(
  dialog: Page,
  dialogPath: RegExp,
): Promise<string> {
  await dialog.waitForURL(dialogPath);
  await expect
    .poll(() =>
      dialog.evaluate(
        () =>
          (window as unknown as OfficeStubWindow).__officeStub.messages.length,
      ),
    )
    .toBe(1);
  return dialog.evaluate(
    () => (window as unknown as OfficeStubWindow).__officeStub.messages[0],
  );
}

/** URL the pane asked Office to open as its sign-in dialog. */
export async function requestedOfficeDialogUrl(pane: Page): Promise<string> {
  const url = () =>
    pane.evaluate(
      () => (window as unknown as OfficeStubWindow).__officeStub.dialog?.url,
    );
  await expect.poll(url).toBeTruthy();
  return (await url()) as string;
}

export async function answerOfficeDialog(
  pane: Page,
  message: string,
): Promise<void> {
  await pane.evaluate((value) => {
    (window as unknown as OfficeStubWindow).__officeStub.dialog?.send(value);
  }, message);
}

export async function closeOfficeDialogByUser(pane: Page): Promise<void> {
  await pane.evaluate(() => {
    (window as unknown as OfficeStubWindow).__officeStub.dialog?.closeByUser();
  });
}
