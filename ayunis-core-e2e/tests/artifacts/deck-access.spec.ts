import { generatedApi } from '../../src/clients/api/generated-api';
import {
  deckSlides,
  getArtifact,
  getArtifactData,
} from '../../src/clients/api/artifacts.client';
import { callToolInThread } from '../../src/clients/api/runs.client';
import {
  createArtifactWithTool,
  createChat,
} from '../../src/factories/artifact.factory';
import { createMemberSession } from '../../src/factories/user.factory';
import { test, expect } from '../../src/fixtures/test';

const slide = (title: string) =>
  `import { ContentSlide } from "@ayunis/slides";\n\nexport default function Slide() {\n  return <ContentSlide title="${title}"><p>${title}</p></ContentSlide>;\n}`;

const COUNCIL_SLIDES = [
  'Haushalt 2027',
  'Ausgangslage',
  'Schulen',
  'Straßen',
  'Digitales Bürgerbüro',
  'Personal',
  'Investitionen',
  'Risiken',
  'Zeitplan',
  'Beschlussvorschlag',
].map(slide);

test('keeps a deck and its data to its owner while the owner is a member of its workspace', async ({
  api,
  mail,
}) => {
  test.setTimeout(120_000);
  const suffix = `${Date.now()}`;
  const owner = await createMemberSession(api, mail, `deck-owner-${suffix}`);
  const colleague = await createMemberSession(
    api,
    mail,
    `deck-colleague-${suffix}`,
  );
  try {
    const workspace = await generatedApi.workspacesControllerCreate(
      { name: `Gemeinderat ${suffix}`, icon: 'building-2' },
      { api },
    );
    await generatedApi.workspaceMembersControllerAdd(
      workspace.id,
      { userIds: [owner.member.id, colleague.member.id], role: 'user' },
      { api },
    );
    const workspaceChat = await createChat(owner.api, workspace.id);
    const deckId = await createArtifactWithTool(
      owner.api,
      workspaceChat,
      'create_deck',
      {
        title: 'Haushalt 2027',
        slides: COUNCIL_SLIDES.slice(0, 2),
        datasets: [
          { name: 'ziele', columns: ['Kennzahl', 'Ziel'], rows: [['Minuten', 15]] },
        ],
      },
    );

    await expect(getArtifact(colleague.api, deckId)).rejects.toThrow(
      /\(HTTP 404\)/,
    );
    await expect(getArtifactData(colleague.api, deckId)).rejects.toThrow(
      /\(HTTP 404\)/,
    );
    expect((await getArtifact(owner.api, deckId)).type).toBe('deck');
    expect((await getArtifactData(owner.api, deckId)).datasets).toEqual([
      expect.objectContaining({ name: 'ziele', status: 'available' }),
    ]);

    await generatedApi.workspaceMembersControllerRemove(
      workspace.id,
      owner.member.id,
      { api },
    );
    await expect(getArtifact(owner.api, deckId)).rejects.toThrow(
      /\(HTTP 404\)/,
    );
    await expect(getArtifactData(owner.api, deckId)).rejects.toThrow(
      /\(HTTP 404\)/,
    );

    await generatedApi.workspaceMembersControllerAdd(
      workspace.id,
      { userIds: [owner.member.id], role: 'user' },
      { api },
    );
    expect((await getArtifact(owner.api, deckId)).type).toBe('deck');
    expect((await getArtifactData(owner.api, deckId)).datasets).toHaveLength(1);
  } finally {
    await owner.api.dispose();
    await colleague.api.dispose();
  }
});

test('changes a deck slide by slide, one version per call, leaving the other slides as they were', async ({
  api,
}) => {
  test.setTimeout(120_000);
  const chat = await createChat(api);
  const deckId = await createArtifactWithTool(api, chat, 'create_deck', {
    title: 'Haushalt 2027',
    slides: COUNCIL_SLIDES,
  });
  const v1 = deckSlides(await getArtifact(api, deckId));
  expect(v1).toHaveLength(10);

  await callToolInThread(api, chat, 'edit_deck', {
    artifact_id: deckId,
    expected_version: 1,
    operations: [
      {
        op: 'edit',
        slide_id: v1[2].id,
        old_text: '<p>Schulen</p>',
        new_text: '<p>Zwei Grundschulen werden saniert</p>',
      },
    ],
  });
  const v2 = deckSlides(await getArtifact(api, deckId), 2);
  expect(v2.map((s) => s.id)).toEqual(v1.map((s) => s.id));
  expect(v2.filter((s, i) => s.code !== v1[i].code).map((s) => s.id)).toEqual(
    [v1[2].id],
  );

  await callToolInThread(api, chat, 'edit_deck', {
    artifact_id: deckId,
    expected_version: 2,
    operations: [{ op: 'add', code: slide('Fragen'), position: 2 }],
  });
  await callToolInThread(api, chat, 'edit_deck', {
    artifact_id: deckId,
    expected_version: 3,
    operations: [{ op: 'delete', slide_id: v1[7].id }],
  });
  await callToolInThread(api, chat, 'edit_deck', {
    artifact_id: deckId,
    expected_version: 4,
    operations: [{ op: 'move', slide_id: v1[9].id, position: 1 }],
  });
  const stale = await callToolInThread(api, chat, 'edit_deck', {
    artifact_id: deckId,
    expected_version: 1,
    operations: [{ op: 'delete', slide_id: v1[1].id }],
  });
  expect(stale).toContain('Version conflict');

  const deck = await getArtifact(api, deckId);
  expect(deck.currentVersionNumber).toBe(5);
  const v3 = deckSlides(deck, 3);
  const v5 = deckSlides(deck, 5);
  expect(v3).toHaveLength(11);
  expect(v3[1].id).not.toBe(v1[1].id);
  expect(v5.map((s) => s.id)).toEqual([
    v1[9].id,
    v1[0].id,
    v3[1].id,
    ...[1, 2, 3, 4, 5, 6, 8].map((i) => v1[i].id),
  ]);
  const v2Code = new Map(v2.map((s) => [s.id, s.code]));
  const kept = v5.filter((s) => v2Code.has(s.id));
  expect(kept).toHaveLength(9);
  expect(kept.map((s) => s.code)).toEqual(kept.map((s) => v2Code.get(s.id)));
});
