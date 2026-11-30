import { test, expect } from '../../src/fixtures/test';
import { sendMessage, startThread } from '../../src/flows/chat.flow';

test('edits an earlier prompt and keeps the answers as they are', async ({
  page,
}) => {
  const userMessages = page.getByTestId('user-message');
  const answers = page.getByTestId('assistant-message');
  await startThread(page, 'E2E erste Frage');
  await sendMessage(page, 'E2E zweite Frage');
  await expect(answers).toHaveCount(2);

  await page.getByTestId('message-edit').first().click();
  await page.getByTestId('message-edit-input').fill('E2E erste Frage, neu');
  await page.getByTestId('message-edit-submit').click();

  await expect(page.getByTestId('message-edit-input')).toHaveCount(0);
  await expect(userMessages.first()).toContainText('E2E erste Frage, neu');
  await expect(userMessages).toHaveCount(2);
  await expect(answers).toHaveCount(2);

  await page.reload();
  await expect(userMessages.first()).toContainText('E2E erste Frage, neu');
  await expect(userMessages.last()).toContainText('E2E zweite Frage');
  await expect(answers).toHaveCount(2);
});
