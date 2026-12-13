import { test, expect } from '../../src/fixtures/test';
import { sendMessage, startThread } from '../../src/flows/chat.flow';
import { createMemberSession } from '../../src/factories/user.factory';
import { requestAnswerRegeneration } from '../../src/clients/api/runs.client';
import { getThread } from '../../src/clients/api/threads.client';

test('regenerates the last answer for its edited prompt, only for the chat owner', async ({
  page,
  api,
  mail,
}) => {
  const answers = page.getByTestId('assistant-message');
  const regenerate = page.getByTestId('message-regenerate');
  const threadId = await startThread(page, 'Name this chat Alpha');
  await sendMessage(page, 'Name this chat Beta');
  await expect(answers).toHaveCount(2);
  await expect(answers.last()).toContainText('Beta');
  await expect(regenerate).toHaveCount(1);
  const answerBefore = (await getThread(api, threadId)).messages.at(-1)?.id;

  const { api: memberApi } = await createMemberSession(
    api,
    mail,
    `regenerate-${Date.now()}`,
  );
  try {
    expect(await requestAnswerRegeneration(memberApi, threadId)).toContain(
      'THREAD_NOT_FOUND',
    );
  } finally {
    await memberApi.dispose();
  }
  expect((await getThread(api, threadId)).messages.at(-1)?.id).toBe(
    answerBefore,
  );

  await page.getByTestId('message-edit').last().click();
  await page.getByTestId('message-edit-input').fill('Name this chat Gamma');
  await page.getByTestId('message-edit-submit').click();
  await expect(page.getByTestId('message-edit-input')).toHaveCount(0);
  await regenerate.click();

  await expect(answers.last()).toContainText('Gamma');
  await expect(answers).toHaveCount(2);
  await expect(answers.first()).toContainText('Alpha');

  await page.reload();
  await expect(answers).toHaveCount(2);
  await expect(answers.first()).toContainText('Alpha');
  await expect(answers.last()).toContainText('Gamma');
  await expect(regenerate).toHaveCount(1);
});
