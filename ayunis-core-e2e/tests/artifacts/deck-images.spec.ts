import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { APIRequestContext, FrameLocator, Page } from '@playwright/test';
import { generatedApi } from '../../src/clients/api/generated-api';
import {
  getArtifactData,
  getDeckImageResponse,
} from '../../src/clients/api/artifacts.client';
import { permitImageModel } from '../../src/clients/api/models.client';
import { callToolInThread } from '../../src/clients/api/runs.client';
import {
  deleteThread,
  getMessageImageResponse,
  getThread,
  sendThreadMessageWithImage,
} from '../../src/clients/api/threads.client';
import {
  deckImageStorageKeys,
  messageImageStorageKey,
} from '../../src/clients/deck-images.database.client';
import {
  deleteObject,
  objectExists,
} from '../../src/clients/object-storage.client';
import {
  createArtifactWithTool,
  createChat,
} from '../../src/factories/artifact.factory';
import { createMemberSession } from '../../src/factories/user.factory';
import { sendMessage } from '../../src/flows/chat.flow';
import { test, expect } from '../../src/fixtures/test';

const PHOTO_PATH = fileURLToPath(
  new URL(
    '../../../ayunis-core-backend/src/domain/models/infrastructure/adapters/image-generation/fixtures/mobile-hdr.jpg',
    import.meta.url,
  ),
);

const PHOTO_SLIDE = `import { ImageTextSlide } from "@ayunis/slides";

export default function Slide() {
  return <ImageTextSlide title="Das Rathaus" image="rathaus" imagePosition="left"><p>Saniert 2026</p></ImageTextSlide>;
}`;

const POSTER_SLIDE = `import { Slide, SlideImage } from "@ayunis/slides";

export default function Poster() {
  return (
    <Slide>
      <SlideImage name="plakat" x={80} y={80} width={520} height={520} fit="contain" />
      <SlideImage name="fehlt" x={680} y={80} width={520} height={520} />
    </Slide>
  );
}`;

/**
 * Uploads the photo with a message and returns its `[image ref: …]` and the
 * bytes the chat stored, which the upload normalises.
 */
async function uploadPhoto(
  api: APIRequestContext,
  chat: string,
): Promise<{ ref: string; messageId: string; bytes: Buffer }> {
  const response = await sendThreadMessageWithImage(api, chat, 'Das Rathaus', {
    name: 'rathaus.jpg',
    mimeType: 'image/jpeg',
    buffer: await readFile(PHOTO_PATH),
  });
  expect(response.ok()).toBe(true);
  const message = (await getThread(api, chat)).messages.find(
    (candidate) =>
      candidate.role === 'user' &&
      candidate.content.some((content) => content.type === 'image'),
  );
  if (!message) throw new Error('The photo was not stored with a message');
  const stored = await getMessageImageResponse(api, chat, message.id);
  return {
    ref: `${message.id}:0`,
    messageId: message.id,
    bytes: await stored.body(),
  };
}

/** Has the mock model generate an image and returns its ID. */
async function generateImage(api: APIRequestContext, chat: string) {
  const run = await callToolInThread(api, chat, 'generate_image', {
    prompt: 'Plakat zum Haushalt 2027',
  });
  const id = /tool-result::([0-9a-f-]{36})/.exec(run)?.[1];
  if (!id) throw new Error(`generate_image returned no ID: ${run.slice(-500)}`);
  return id;
}

function deckFrame(page: Page): FrameLocator {
  return page
    .getByTestId('deck-preview')
    .contentFrame()
    .getByTestId('jsx-artifact-sandbox')
    .contentFrame();
}

async function expectShown(deck: FrameLocator, name: string) {
  const image = deck.locator(
    `[data-slide-id][data-current] img[data-slide-image="${name}"]`,
  );
  await expect(image).toBeVisible();
  await expect
    .poll(() =>
      image.evaluate((element: HTMLImageElement) => element.naturalWidth),
    )
    .toBeGreaterThan(0);
}

test('shows an uploaded photo and a generated image on slides, and the check names an image the deck does not hold', async ({
  page,
  api,
}) => {
  test.setTimeout(150_000);
  await permitImageModel(api);
  const chat = await createChat(api);
  const photo = await uploadPhoto(api, chat);
  const generated = await generateImage(api, chat);
  const deckId = await createArtifactWithTool(api, chat, 'create_deck', {
    title: 'Haushalt 2027',
    slides: [PHOTO_SLIDE, POSTER_SLIDE],
    images: [
      { name: 'rathaus', image_ref: photo.ref },
      { name: 'plakat', image_ref: generated },
    ],
  });

  await page.goto(`/chats/${chat}?artifactId=${deckId}`);
  const deck = deckFrame(page);
  await expectShown(deck, 'rathaus');
  await page.getByTestId('deck-next').click();
  await expectShown(deck, 'plakat');
  await expect(
    deck.locator(
      '[data-slide-id][data-current] [data-slide-image="fehlt"][data-slide-image-missing]',
    ),
  ).toBeVisible();

  await page.goto(`/chats/${chat}`);
  const answers = page.getByTestId('assistant-message');
  await expect(answers.first()).toBeVisible();
  const before = await answers.count();
  await sendMessage(
    page,
    `E2E call tool: ${JSON.stringify({ name: 'check_artifact', arguments: { artifact_id: deckId } })}`,
  );
  const answer = answers.nth(before);
  await expect(answer).toContainText('tool-result::Checked version', {
    timeout: 60_000,
  });
  const result = (await answer.textContent()) ?? '';
  expect(result).toContain(
    'It shows image "fehlt", but the deck has no image of that name',
  );
  expect(result).not.toMatch(/"(rathaus|plakat)", which/);
  expect(result).toMatch(/No problems on slide 1 \(ID /);
});

test('keeps deck images to whoever may open the deck, independent of the chat image, and deletes their copies with the binding and the chat', async ({
  api,
  mail,
}) => {
  test.setTimeout(150_000);
  const suffix = `${Date.now()}`;
  const owner = await createMemberSession(api, mail, `deck-img-owner-${suffix}`);
  const colleague = await createMemberSession(
    api,
    mail,
    `deck-img-colleague-${suffix}`,
  );
  try {
    const workspace = await generatedApi.workspacesControllerCreate(
      { name: `Bauamt ${suffix}`, icon: 'building-2' },
      { api },
    );
    await generatedApi.workspaceMembersControllerAdd(
      workspace.id,
      { userIds: [owner.member.id, colleague.member.id], role: 'user' },
      { api },
    );
    const chat = await createChat(owner.api, workspace.id);
    const photo = await uploadPhoto(owner.api, chat);
    const deckId = await createArtifactWithTool(owner.api, chat, 'create_deck', {
      title: 'Bauvorhaben',
      slides: [PHOTO_SLIDE],
      images: [{ name: 'rathaus', image_ref: photo.ref }],
    });
    const status = async (session: APIRequestContext, name = 'rathaus') =>
      (await getDeckImageResponse(session, deckId, name)).status();

    // Another member of the workspace can't open the owner's deck.
    expect(await status(colleague.api)).toBe(404);
    const served = await getDeckImageResponse(owner.api, deckId, 'rathaus');
    expect(served.status()).toBe(200);
    expect(served.headers()['content-type']).toBe('image/jpeg');
    expect(served.headers()['x-content-type-options']).toBe('nosniff');
    expect(await served.body()).toEqual(photo.bytes);
    expect((await getArtifactData(owner.api, deckId)).images).toEqual([
      expect.objectContaining({ name: 'rathaus', contentType: 'image/jpeg' }),
    ]);

    await generatedApi.workspaceMembersControllerRemove(
      workspace.id,
      owner.member.id,
      { api },
    );
    expect(await status(owner.api)).toBe(404);
    await generatedApi.workspaceMembersControllerAdd(
      workspace.id,
      { userIds: [owner.member.id], role: 'user' },
      { api },
    );
    expect(await status(owner.api)).toBe(200);

    const tooMany = await callToolInThread(owner.api, chat, 'edit_deck', {
      artifact_id: deckId,
      expected_version: 1,
      operations: [],
      images: Array.from({ length: 17 }, (_, i) => ({
        name: `bild${i}`,
        image_ref: photo.ref,
      })),
    });
    expect(tooMany).toContain('must NOT have more than 16 items');

    const first = (await deckImageStorageKeys(deckId)).rathaus;
    await callToolInThread(owner.api, chat, 'edit_deck', {
      artifact_id: deckId,
      expected_version: 1,
      operations: [],
      images: [{ name: 'zweites', image_ref: photo.ref }],
      remove_images: ['rathaus'],
    });
    expect(await status(owner.api)).toBe(404);
    expect(await objectExists(first)).toBe(false);
    const second = (await deckImageStorageKeys(deckId)).zweites;
    expect(await objectExists(second)).toBe(true);

    // The deck holds its own copy: the chat image going away doesn't touch it.
    const source = await messageImageStorageKey(chat, photo.messageId, '.jpg');
    expect(second).not.toBe(source);
    await deleteObject(source);
    expect(await status(owner.api, 'zweites')).toBe(200);

    await deleteThread(owner.api, chat);
    expect(await status(owner.api, 'zweites')).toBe(404);
    expect(await deckImageStorageKeys(deckId)).toEqual({});
    expect(await objectExists(second)).toBe(false);
  } finally {
    await owner.api.dispose();
    await colleague.api.dispose();
  }
});
