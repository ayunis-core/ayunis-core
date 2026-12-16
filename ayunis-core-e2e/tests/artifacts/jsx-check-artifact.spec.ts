import { listThreadArtifacts } from '../../src/clients/api/artifacts.client';
import { permitVisionLanguageModel } from '../../src/clients/api/models.client';
import {
  createArtifactWithTool,
  createChat,
} from '../../src/factories/artifact.factory';
import { sendMessage } from '../../src/flows/chat.flow';
import { test, expect } from '../../src/fixtures/test';

// The artifact under test throws on purpose, and Playwright reports errors of
// the sandbox frames as page errors.
test.use({ allowPageErrors: true });

const BROKEN_SOURCE = `export default function App() {
  throw new Error("E2E broken preview");
}`;

test('checks a JSX artifact in the browser and hands the model its error with a screenshot, and the panel asks the assistant to fix it', async ({
  page,
  api,
}) => {
  test.setTimeout(120_000);
  const chat = await createChat(
    api,
    undefined,
    await permitVisionLanguageModel(api),
  );
  const artifactId = await createArtifactWithTool(api, chat, 'create_jsx', {
    title: 'Kaputte Vorschau',
    content: BROKEN_SOURCE,
  });

  await page.goto(`/chats/${chat}`);
  await sendMessage(
    page,
    `E2E call tool: ${JSON.stringify({
      name: 'check_artifact',
      arguments: { artifact_id: artifactId, version: 1 },
    })}`,
  );
  const answer = page.getByTestId('assistant-message').last();
  await expect(answer).toContainText('E2E broken preview');
  await expect(answer).toContainText('[images:1]');

  await page.goto(`/chats/${chat}?artifactId=${artifactId}`);
  await expect(page.getByTestId('jsx-artifact-error')).toContainText(
    'E2E broken preview',
  );
  await page.getByTestId('jsx-artifact-fix').click();
  const request = page.getByTestId('user-message').last();
  await expect(request).toContainText(artifactId);
  await expect(request).toContainText('E2E broken preview');
  expect(await listThreadArtifacts(api, chat)).toHaveLength(1);
});
