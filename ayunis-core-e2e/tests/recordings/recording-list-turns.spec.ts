import { randomUUID } from 'node:crypto';
import type { APIRequestContext, Browser, Locator } from '@playwright/test';
import { generatedApi } from '../../src/clients/api/generated-api';
import { permitEmbeddingModel } from '../../src/clients/api/models.client';
import {
  createRecording,
  requestRecordingSpeakerRename,
} from '../../src/clients/api/recordings.client';
import { addTeamMember } from '../../src/clients/api/teams.client';
import { getThreadSourceCitationResponse } from '../../src/clients/api/threads.client';
import type { SourceCitationResponseDto } from '../../src/clients/generated/ayunisCoreAPI.schemas';
import { createRecordingAccessFixture } from '../../src/factories/recording-access.factory';
import {
  citedChunkIds,
  listTurnsInNewChat,
  type RecordingTurnsArguments,
  uploadSearchableAudio,
} from '../../src/flows/recording-search.flow';
import { test, expect } from '../../src/fixtures/test';

// The transcription contract server answers with three turns: speaker_0
// (Speaker 1) at 0.2 s, speaker_1 (Speaker 2) at 1.6 s, speaker_0 at 3.0 s.
const WELCOME = 'Willkommen zur Sitzung des Gemeinderats.';
const THANKS = 'Danke, wir beginnen mit dem Haushalt.';
const DECIDED = 'Der Haushalt ist beschlossen.';

async function openAs(browser: Browser, api: APIRequestContext) {
  const context = await browser.newContext({
    storageState: await api.storageState(),
  });
  return { context, page: await context.newPage() };
}

/** The turns the answer lists, as `<start> <speaker>: <text>`. */
async function turnsIn(answer: Locator): Promise<string[]> {
  const text = await answer.innerText();
  const count = Number(/recording-turns::(\d+)/.exec(text)?.[1]);
  const turns = [WELCOME, THANKS, DECIDED]
    .flatMap((said) =>
      [
        ...text.matchAll(
          new RegExp(`(\\d\\d:\\d\\d:\\d\\d\\.\\d{3}) ([^:\\n]+): ${said}`, 'g'),
        ),
      ].map((match) => ({ at: match.index, turn: match[0] })),
    )
    .sort((a, b) => a.at - b.at)
    .map(({ turn }) => turn);
  expect(turns).toHaveLength(count);
  return turns;
}

test('recording_list_turns reads a readable recording turn by turn with its speakers named, by speaker and from a time, each turn cited by its chunk; never another user’s, a foreign team’s or another workspace’s recording', async ({
  browser,
  mail,
}) => {
  test.setTimeout(300_000);
  const key = randomUUID().slice(0, 8);
  const fixture = await createRecordingAccessFixture(
    key,
    mail,
    test.info().outputPath('recording-list-turns-org.json'),
  );
  const { admin, outsider, team } = fixture;
  const adminSession = await openAs(browser, admin.api);
  const outsiderSession = await openAs(browser, outsider.api);
  try {
    await permitEmbeddingModel(admin.api);
    const council = await createRecording(admin.api, {
      ownerType: 'personal',
      name: `Gemeinderat März ${key}`,
    });
    const committee = await createRecording(admin.api, {
      ownerType: 'team',
      teamId: team.id,
      name: `Bauausschuss ${key}`,
    });
    const [retreatSpace, otherSpace] = await Promise.all(
      [`Klausur ${key}`, `Kasse ${key}`].map((name) =>
        generatedApi.workspacesControllerCreate(
          { name, icon: 'building-2' },
          { api: admin.api },
        ),
      ),
    );
    const retreat = await createRecording(admin.api, {
      ownerType: 'workspace',
      workspaceId: retreatSpace.id,
      name: `Klausurtagung ${key}`,
    });
    for (const recording of [council, committee, retreat]) {
      await uploadSearchableAudio(admin.api, recording.id);
    }
    expect(
      (
        await requestRecordingSpeakerRename(
          admin.api,
          council.id,
          'speaker_0',
          'Daniel Benner',
        )
      ).status(),
    ).toBe(200);
    const turnsAsAdmin = async (
      turns: RecordingTurnsArguments,
      workspaceId?: string,
    ) =>
      turnsIn(
        (
          await listTurnsInNewChat(adminSession.page, admin.api, turns, {
            workspaceId,
          })
        ).answer,
      );

    // The whole transcript in order, speakers named or "Speaker N"; every
    // turn is cited by a chunk that shows it with its speaker named.
    const whole = await listTurnsInNewChat(adminSession.page, admin.api, {
      recordingId: council.id,
    });
    expect(await turnsIn(whole.answer)).toEqual([
      `00:00:00.200 Daniel Benner: ${WELCOME}`,
      `00:00:01.600 Speaker 2: ${THANKS}`,
      `00:00:03.000 Daniel Benner: ${DECIDED}`,
    ]);
    const chunkIds = [...new Set(await citedChunkIds(whole.answer))];
    expect(chunkIds.length).toBeGreaterThan(0);
    const cited = await Promise.all(
      chunkIds.map(async (chunkId) => {
        const response = await getThreadSourceCitationResponse(
          admin.api,
          whole.threadId,
          chunkId,
        );
        expect(response.status()).toBe(200);
        return (await response.json()) as SourceCitationResponseDto;
      }),
    );
    expect(cited.map((citation) => citation.recording?.id)).toEqual(
      chunkIds.map(() => council.id),
    );
    const citedText = cited.map((citation) => citation.chunk.content).join('\n');
    expect(citedText).toContain(`Daniel Benner: ${WELCOME}`);
    expect(citedText).toContain(`Speaker 2: ${THANKS}`);
    expect(citedText).toContain(`Daniel Benner: ${DECIDED}`);

    // A speaker's turns, by whole words of the name or, unnamed, "Speaker N".
    expect(
      await turnsAsAdmin({ recordingId: council.id, speaker: 'benner' }),
    ).toEqual([
      `00:00:00.200 Daniel Benner: ${WELCOME}`,
      `00:00:03.000 Daniel Benner: ${DECIDED}`,
    ]);
    expect(
      await turnsAsAdmin({ recordingId: council.id, speaker: 'Dan' }),
    ).toEqual([]);
    expect(
      await turnsAsAdmin({ recordingId: council.id, speaker: 'Speaker 2' }),
    ).toEqual([`00:00:01.600 Speaker 2: ${THANKS}`]);

    // Continued from a time.
    expect(
      await turnsAsAdmin({ recordingId: council.id, fromSeconds: 1.6 }),
    ).toEqual([
      `00:00:01.600 Speaker 2: ${THANKS}`,
      `00:00:03.000 Daniel Benner: ${DECIDED}`,
    ]);

    // An unknown recording, or one that is no id, reads nothing.
    expect(await turnsAsAdmin({ recordingId: randomUUID() })).toEqual([]);
    expect(await turnsAsAdmin({ recordingId: council.name })).toEqual([]);

    // A workspace recording only in a chat of its workspace.
    expect(await turnsAsAdmin({ recordingId: retreat.id })).toEqual([]);
    expect(
      await turnsAsAdmin({ recordingId: retreat.id }, otherSpace.id),
    ).toEqual([]);
    expect(
      await turnsAsAdmin({ recordingId: retreat.id }, retreatSpace.id),
    ).toHaveLength(3);

    // Another user reads neither the admin's own recording nor the team's
    // until they join the team.
    const turnsAsOutsider = async (recordingId: string) =>
      turnsIn(
        (
          await listTurnsInNewChat(outsiderSession.page, outsider.api, {
            recordingId,
          })
        ).answer,
      );
    expect(await turnsAsOutsider(council.id)).toEqual([]);
    expect(await turnsAsOutsider(committee.id)).toEqual([]);
    await addTeamMember(admin.api, team.id, outsider.id);
    expect(await turnsAsOutsider(committee.id)).toEqual([
      `00:00:00.200 Speaker 1: ${WELCOME}`,
      `00:00:01.600 Speaker 2: ${THANKS}`,
      `00:00:03.000 Speaker 1: ${DECIDED}`,
    ]);
    expect(await turnsAsOutsider(council.id)).toEqual([]);
  } finally {
    await adminSession.context.close();
    await outsiderSession.context.close();
    await fixture.dispose();
  }
});
