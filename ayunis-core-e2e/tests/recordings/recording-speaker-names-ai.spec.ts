import { randomUUID } from "node:crypto";
import type { APIRequestContext, Browser } from "@playwright/test";
import {
  getEffectiveDefaultModel,
  permitEmbeddingModel,
} from "../../src/clients/api/models.client";
import {
  createRecording,
  getCreatedSummaryId,
  requestRecordingSpeakerRename,
  requestRecordingSummaryEdit,
} from "../../src/clients/api/recordings.client";
import { addTeamMember } from "../../src/clients/api/teams.client";
import {
  getThreadSourceCitationResponse,
  requestThreadCreation,
} from "../../src/clients/api/threads.client";
import type { SourceCitationResponseDto } from "../../src/clients/generated/ayunisCoreAPI.schemas";
import { createRecordingAccessFixture } from "../../src/factories/recording-access.factory";
import { sendMessage } from "../../src/flows/chat.flow";
import {
  citedChunkIds,
  searchRecordingsInNewChat,
  uploadSearchableAudio,
} from "../../src/flows/recording-search.flow";
import { test, expect } from "../../src/fixtures/test";

// The transcription contract server answers with speaker_0 (Speaker 1) and
// speaker_1 (Speaker 2).
const SUMMARY_WITH_TOKENS =
  "## Teilnehmende\n\n- {{speaker:1}} (Vorsitz)\n- {{speaker:2}}";

async function openAs(browser: Browser, api: APIRequestContext) {
  const context = await browser.newContext({
    storageState: await api.storageState(),
  });
  return { context, page: await context.newPage() };
}

async function rename(
  api: APIRequestContext,
  recordingId: string,
  name: string,
): Promise<void> {
  const response = await requestRecordingSpeakerRename(
    api,
    recordingId,
    "speaker_0",
    name,
  );
  expect(response.status()).toBe(200);
}

async function citations(
  api: APIRequestContext,
  threadId: string,
  chunkIds: string[],
): Promise<SourceCitationResponseDto[]> {
  return Promise.all(
    chunkIds.map(async (chunkId) => {
      const response = await getThreadSourceCitationResponse(
        api,
        threadId,
        chunkId,
      );
      expect(response.status()).toBe(200);
      return (await response.json()) as SourceCitationResponseDto;
    }),
  );
}

test("the AI reads the speakers of a team recording by name, in search results, citations and a chat about it, as renamed; recordingIds never finds a recording the user cannot read", async ({
  browser,
  mail,
}) => {
  test.setTimeout(300_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath("recording-speaker-names-ai-org.json"),
  );
  const { admin, outsider, team } = fixture;
  const outsiderSession = await openAs(browser, outsider.api);
  const adminSession = await openAs(browser, admin.api);
  const page = outsiderSession.page;
  try {
    await permitEmbeddingModel(admin.api);
    const council = await createRecording(admin.api, {
      ownerType: "team",
      teamId: team.id,
      name: `Bauausschuss ${key}`,
    });
    const privateNotes = await createRecording(admin.api, {
      ownerType: "personal",
      name: `Notizen ${key}`,
    });
    await uploadSearchableAudio(admin.api, council.id, { withSummary: true });
    await uploadSearchableAudio(admin.api, privateNotes.id);
    await rename(admin.api, council.id, "Daniel Benner");
    // Edits keep the tokens in the indexed summary chunks.
    expect(
      (
        await requestRecordingSummaryEdit(
          admin.api,
          council.id,
          await getCreatedSummaryId(admin.api, council.id),
          SUMMARY_WITH_TOKENS,
        )
      ).status(),
    ).toBe(200);
    const both = { recordingIds: [council.id, privateNotes.id] };

    // Outside the team, asking for both recordings finds neither.
    const denied = await searchRecordingsInNewChat(page, outsider.api, {
      search: both,
    });
    await expect(denied.answer).toContainText("recording-search::0");

    // In the team: only the team recording, with its speakers named in the
    // result and in the citations.
    await addTeamMember(admin.api, team.id, outsider.id);
    const allowed = await searchRecordingsInNewChat(page, outsider.api, {
      search: both,
    });
    await expect(allowed.answer).toContainText(`${council.name} (transcript)`);
    await expect(allowed.answer).toContainText(`${council.name} (summary)`);
    await expect(allowed.answer).toContainText(
      "speakers: Daniel Benner, Speaker 2",
    );
    await expect(allowed.answer).not.toContainText(privateNotes.name);
    const chunkIds = await citedChunkIds(allowed.answer);
    const cited = await citations(outsider.api, allowed.threadId, chunkIds);
    const transcript = cited.find(
      (citation) => citation.recording?.position === "transcript",
    );
    const summary = cited.find(
      (citation) => citation.recording?.position === "summary",
    );
    expect(transcript?.chunk.content).toMatch(/^\[[^\]]+\] Daniel Benner: /m);
    expect(transcript?.chunk.content).toMatch(/^\[[^\]]+\] Speaker 2: /m);
    expect(transcript?.recording?.speakerNumbers).toEqual([1, 2]);
    expect(transcript?.recording?.speakers).toEqual([
      { number: 1, name: "Daniel Benner" },
      { number: 2, name: null },
    ]);
    await page
      .locator(
        `[data-source-chunk-id="${chunkIds[cited.indexOf(transcript!)]}"]`,
      )
      .click();
    await expect(
      page.getByTestId("source-citation-recording-position"),
    ).toContainText("Daniel Benner");
    await page.keyboard.press("Escape");
    expect(summary?.chunk.content).toBe(
      "## Teilnehmende\n\n- Daniel Benner (Vorsitz)\n- Speaker 2",
    );

    // The personal recording alone stays out of reach for the team member,
    // while its owner finds it, and only it.
    const unreadable = await searchRecordingsInNewChat(page, outsider.api, {
      search: { recordingIds: [privateNotes.id] },
    });
    await expect(unreadable.answer).toContainText("recording-search::0");
    const own = await searchRecordingsInNewChat(adminSession.page, admin.api, {
      search: { recordingIds: [privateNotes.id] },
    });
    await expect(own.answer).toContainText(privateNotes.name);
    await expect(own.answer).not.toContainText(council.name);

    // A chat about the recording gives the model the names.
    const model = await getEffectiveDefaultModel(outsider.api);
    const created = await requestThreadCreation(outsider.api, {
      modelId: model!.id,
      origin: { kind: "recording", recordingId: council.id },
    });
    expect(created.status()).toBe(201);
    const { id: threadId } = (await created.json()) as { id: string };
    await page.goto(`/chats/${threadId}`);
    await sendMessage(page, "E2E quote recording speakers");
    await expect(page.getByTestId("assistant-message").last()).toContainText(
      "recording-speakers::Daniel Benner, Speaker 2|Standard minutes: ## Teilnehmende - Daniel Benner (Vorsitz) - Speaker 2",
    );

    // A rename reaches search and the chat from the next message on,
    // without reindexing.
    await rename(admin.api, council.id, "Anna Weber");
    await sendMessage(page, "E2E quote recording speakers");
    await expect(page.getByTestId("assistant-message").last()).toContainText(
      "recording-speakers::Anna Weber, Speaker 2|Standard minutes: ## Teilnehmende - Anna Weber (Vorsitz) - Speaker 2",
    );
    const renamed = await searchRecordingsInNewChat(page, outsider.api, {
      search: { recordingIds: [council.id] },
    });
    await expect(renamed.answer).toContainText(
      "speakers: Anna Weber, Speaker 2",
    );
  } finally {
    await outsiderSession.context.close();
    await adminSession.context.close();
    await fixture.dispose();
  }
});
