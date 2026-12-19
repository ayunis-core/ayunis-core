import { readFile } from 'node:fs/promises';
import type { APIRequestContext, FrameLocator, Page } from '@playwright/test';
import { deckSlides, getArtifact } from '../../src/clients/api/artifacts.client';
import { callToolInThread } from '../../src/clients/api/runs.client';
import {
  createArtifactWithTool,
  createChat,
} from '../../src/factories/artifact.factory';
import { test, expect } from '../../src/fixtures/test';

const slide = (number: number) => `import { ContentSlide } from "@ayunis/slides";

export default function Slide() {
  return <ContentSlide title="Punkt ${number}"><p data-testid="slide-${number}">Folie ${number}</p><ul><li>Erstens</li><li>Zweitens</li></ul></ContentSlide>;
}`;

async function openDeck(page: Page, api: APIRequestContext, count: number) {
  const chat = await createChat(api);
  const deckId = await createArtifactWithTool(api, chat, 'create_deck', {
    title: 'Haushalt 2027',
    slides: Array.from({ length: count }, (_, i) => slide(i + 1)),
  });
  const ids = deckSlides(await getArtifact(api, deckId)).map(({ id }) => id);
  await page.goto(`/chats/${chat}?artifactId=${deckId}`);
  const deck = page
    .getByTestId('deck-preview')
    .contentFrame()
    .getByTestId('jsx-artifact-sandbox')
    .contentFrame();
  return { chat, deckId, ids, deck };
}

/** The slide the viewer shows large, by its ID, and the panel's counter. */
async function expectCurrent(
  page: Page,
  deck: FrameLocator,
  id: string,
  position: string,
) {
  await expect(deck.locator('[data-slide-id][data-current]')).toHaveAttribute(
    'data-slide-id',
    id,
  );
  await expect(page.getByTestId('deck-position')).toHaveText(position);
}

function fullscreenTestId(page: Page) {
  return page.evaluate(
    () => document.fullscreenElement?.getAttribute('data-testid') ?? null,
  );
}

test('flips through a 10-slide deck with thumbnails and keys, and presents it full screen until Escape', async ({
  page,
  api,
}) => {
  test.setTimeout(90_000);
  const { ids, deck } = await openDeck(page, api, 10);

  await expect(deck.getByTestId('deck-thumbnail')).toHaveCount(10);
  await expectCurrent(page, deck, ids[0], '1 / 10');

  await deck.getByTestId('deck-thumbnail').nth(4).click();
  await expectCurrent(page, deck, ids[4], '5 / 10');
  await expect(deck.getByTestId('deck-thumbnail').nth(4)).toHaveAttribute(
    'aria-current',
    'true',
  );
  await page.keyboard.press('ArrowRight');
  await expectCurrent(page, deck, ids[5], '6 / 10');
  await page.keyboard.press('End');
  await expectCurrent(page, deck, ids[9], '10 / 10');
  await page.keyboard.press('Home');
  await expectCurrent(page, deck, ids[0], '1 / 10');

  await page.getByTestId('deck-next').click();
  await expectCurrent(page, deck, ids[1], '2 / 10');
  await page.keyboard.press('ArrowRight');
  await expectCurrent(page, deck, ids[2], '3 / 10');
  await page.keyboard.press('ArrowLeft');
  await expectCurrent(page, deck, ids[1], '2 / 10');

  // The rail shows the first slides; the last is scrolled out of view.
  await expect(deck.getByTestId('deck-thumbnail').nth(9)).not.toBeInViewport();
  await page.getByTestId('deck-present').click();
  await expect.poll(() => fullscreenTestId(page)).toBe('deck-presentation');
  await expect(deck.getByTestId('deck-viewer')).toHaveAttribute(
    'data-presenting',
    'true',
  );
  await expect(deck.getByTestId('deck-thumbnails')).toBeHidden();
  // Letterboxed: the whole slide on the screen at 16:9, filling its width
  // or its height.
  const viewport = page.viewportSize()!;
  const stage = await deck
    .locator(`[data-slide-id="${ids[1]}"]`)
    .getByTestId('slide-stage')
    .boundingBox();
  expect(stage).toBeTruthy();
  expect(Math.abs(stage!.height - (stage!.width * 720) / 1280)).toBeLessThan(
    1,
  );
  expect(
    Math.min(viewport.width - stage!.width, viewport.height - stage!.height),
  ).toBeLessThan(1);

  await page.keyboard.press('Space');
  await expectCurrent(page, deck, ids[2], '3 / 10');
  await page.keyboard.press('End');
  await expectCurrent(page, deck, ids[9], '10 / 10');
  await page.keyboard.press('Escape');
  await expect.poll(() => fullscreenTestId(page)).toBeNull();
  await expect(deck.getByTestId('deck-viewer')).not.toHaveAttribute(
    'data-presenting',
  );
  await expect(deck.getByTestId('deck-thumbnail').nth(9)).toBeInViewport();
  await expectCurrent(page, deck, ids[9], '10 / 10');
});

test('keeps the current slide when switching to a version where it moved', async ({
  page,
  api,
}) => {
  const { chat, deckId, ids, deck } = await openDeck(page, api, 4);
  await callToolInThread(api, chat, 'edit_deck', {
    artifact_id: deckId,
    expected_version: 1,
    operations: [{ op: 'add', code: slide(0), position: 1 }],
  });
  await page.reload();

  await expect(page.getByTestId('deck-position')).toHaveText('1 / 5');
  await deck.getByTestId('deck-thumbnail').nth(3).click();
  await expectCurrent(page, deck, ids[2], '4 / 5');

  await page.getByTestId('version-history-toggle').click();
  await page
    .locator('[data-testid="version-history-select"][data-version="1"]')
    .click();
  await expectCurrent(page, deck, ids[2], '3 / 4');
  await expect(
    deck.locator(`[data-slide-id="${ids[2]}"]`).getByTestId('slide-3'),
  ).toBeVisible();
});

test('downloads the current slide as a 1920 × 1080 PNG', async ({
  page,
  api,
}) => {
  const { ids, deck } = await openDeck(page, api, 3);
  await deck.getByTestId('deck-thumbnail').nth(1).click();
  await expectCurrent(page, deck, ids[1], '2 / 3');

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('deck-export-png').click(),
  ]);
  expect(download.suggestedFilename()).toBe('Haushalt 2027 2.png');
  const png = await readFile((await download.path())!);
  // The IHDR chunk follows the 8-byte signature: width, then height.
  expect(png.subarray(1, 4).toString('ascii')).toBe('PNG');
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1920, 1080]);
});
