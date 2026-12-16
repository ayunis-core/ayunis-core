import { randomUUID } from 'node:crypto';
import type { APIRequestContext } from '@playwright/test';
import {
  getEffectiveDefaultModel,
  permitEmbeddingModel,
} from '../../src/clients/api/models.client';
import {
  createRecordingTemplate,
  requestRecordingTemplate,
} from '../../src/clients/api/recording-templates.client';
import {
  createRecording,
  getRecording,
  requestRecordingSummaryAddition,
  requestRecordingSummaryDeletion,
} from '../../src/clients/api/recordings.client';
import { addTeamMember } from '../../src/clients/api/teams.client';
import {
  getThreadSourceCitationResponse,
  requestThreadCreation,
} from '../../src/clients/api/threads.client';
import type { SourceCitationResponseDto } from '../../src/clients/generated/ayunisCoreAPI.schemas';
import { createRecordingAccessFixture } from '../../src/factories/recording-access.factory';
import { sendMessage } from '../../src/flows/chat.flow';
import {
  citedChunkIds,
  searchRecordingsInNewChat,
  uploadSearchableAudio,
} from '../../src/flows/recording-search.flow';
import { test, expect } from '../../src/fixtures/test';

// Same database, served by a second backend that leaves recordings off for
// organizations without a setting (see .github/workflows/e2e-tests.yml).
const disabledApiUrl =
  process.env.E2E_RECORDINGS_DISABLED_API_URL ??
  process.env.E2E_RECORDINGS_DISABLED_BASE_URL ??
  'http://localhost:3003';

// The mock model ends minutes from a stored template with the first line of
// its instructions, which tells the sets apart.
const AGENDA = 'Gliedere nach Tagesordnungspunkten.';

async function citationsOf(
  api: APIRequestContext,
  threadId: string,
  chunkIds: string[],
): Promise<Map<string, SourceCitationResponseDto>> {
  const citations = await Promise.all(
    chunkIds.map(async (chunkId) => {
      const response = await getThreadSourceCitationResponse(
        api,
        threadId,
        chunkId,
      );
      expect(response.status()).toBe(200);
      return [chunkId, (await response.json()) as SourceCitationResponseDto];
    }),
  );
  return new Map(citations as [string, SourceCitationResponseDto][]);
}

test('an organization member finds, cites and discusses every set of minutes of a team recording by its template name once in the team, also from a template they cannot read, and no longer cites deleted minutes', async ({
  browser,
  mail,
}) => {
  test.setTimeout(300_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-minutes-chat-org.json'),
  );
  const { admin, outsider, team } = fixture;
  const context = await browser.newContext({
    storageState: outsider.storageState,
  });
  const page = await context.newPage();

  try {
    await permitEmbeddingModel(admin.api);
    const name = `Gemeinderat ${key}`;
    const recording = await createRecording(admin.api, {
      ownerType: 'team',
      teamId: team.id,
      name,
    });
    // The first minutes come from the built-in template the upload sends by
    // default.
    await uploadSearchableAudio(admin.api, recording.id, { withSummary: true });
    // The manager's personal template, which nobody else can read.
    const templateName = `Ratsprotokoll ${key}`;
    const council = await createRecordingTemplate(admin.api, {
      ownerType: 'personal',
      name: templateName,
      instructions: AGENDA,
    });
    const added = await requestRecordingSummaryAddition(
      admin.api,
      recording.id,
      council.id,
    );
    expect(added.status()).toBe(201);
    const { id: councilSetId } = (await added.json()) as { id: string };
    await expect
      .poll(
        async () =>
          (await getRecording(admin.api, recording.id)).summaries.map(
            ({ status }) => status,
          ),
        { timeout: 60_000 },
      )
      .toEqual(['ready', 'ready']);
    const search = { search: { recordingIds: [recording.id] } };

    // Outside the team: no minutes are found.
    const denied = await searchRecordingsInNewChat(page, outsider.api, search);
    await expect(denied.answer).toContainText('recording-search::0');

    // In the team: both sets are found, each named by its template, also the
    // one from the template the member still cannot read.
    await addTeamMember(admin.api, team.id, outsider.id);
    expect(
      (await requestRecordingTemplate(outsider.api, council.id)).status(),
    ).toBe(404);
    const found = await searchRecordingsInNewChat(page, outsider.api, search);
    await expect(found.answer).toContainText('template: Standard minutes');
    await expect(found.answer).toContainText(`template: ${templateName}`);
    const citations = await citationsOf(
      outsider.api,
      found.threadId,
      await citedChunkIds(found.answer),
    );
    const summaryCitations = [...citations].filter(
      ([, citation]) => citation.recording?.position === 'summary',
    );
    expect(
      summaryCitations.map(([, citation]) => citation.recording?.summary),
    ).toEqual(
      expect.arrayContaining([
        { builtInTemplate: true },
        { builtInTemplate: false, templateName },
      ]),
    );
    const [councilChunkId, councilCitation] = summaryCitations.find(
      ([, citation]) => citation.recording?.summary?.templateName,
    )!;
    expect(councilCitation.chunk.content).toContain(AGENDA);

    // The citation dialog names the template of the cited minutes.
    await page.locator(`[data-source-chunk-id="${councilChunkId}"]`).click();
    const position = page.getByTestId('source-citation-recording-position');
    await expect(position).toHaveAttribute('data-position', 'summary');
    await expect(position).toContainText(templateName);
    await page.keyboard.press('Escape');

    // A chat about the recording gets both sets, each by its template name.
    const created = await requestThreadCreation(outsider.api, {
      modelId: (await getEffectiveDefaultModel(outsider.api))!.id,
      origin: { kind: 'recording', recordingId: recording.id },
    });
    expect(created.status()).toBe(201);
    const { id: chatId } = (await created.json()) as { id: string };
    await page.goto(`/chats/${chatId}`);
    await sendMessage(page, 'E2E quote recording speakers');
    const answer = page.getByTestId('assistant-message').last();
    await expect(answer).toContainText('|Standard minutes: ');
    await expect(answer).toContainText(`|${templateName}: `);
    await expect(answer).toContainText(AGENDA);

    // With recordings off, the citation is not found.
    expect(
      (
        await getThreadSourceCitationResponse(
          outsider.api,
          found.threadId,
          councilChunkId,
          disabledApiUrl,
        )
      ).status(),
    ).toBe(404);

    // Deleted minutes are neither cited nor found any more.
    expect(
      (
        await requestRecordingSummaryDeletion(
          admin.api,
          recording.id,
          councilSetId,
        )
      ).status(),
    ).toBe(204);
    expect(
      (
        await getThreadSourceCitationResponse(
          outsider.api,
          found.threadId,
          councilChunkId,
        )
      ).status(),
    ).toBe(404);
    const afterDeletion = await searchRecordingsInNewChat(
      page,
      outsider.api,
      search,
    );
    await expect(afterDeletion.answer).toContainText(
      'template: Standard minutes',
    );
    await expect(afterDeletion.answer).not.toContainText(templateName);
  } finally {
    await context.close();
    await fixture.dispose();
  }
});
