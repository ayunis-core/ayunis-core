import { request } from '@playwright/test';
import { login } from '../src/clients/api/auth.client';
import {
  createLanguageCatalogModel,
  permitLanguageModel,
} from '../src/clients/api/models.client';
import {
  createEmptyThread,
  sendThreadMessage,
} from '../src/clients/api/threads.client';
import { config } from '../src/config';
import type { PrMediaContext, PrMediaScene } from './types';

// About 27 tokens each. With a 5,000-token window, two messages of 22 and a
// third of 18 sentences pass the compaction threshold on the third message.
const SENTENCE =
  'Der Bauantrag für das Gemeindehaus wurde am Montag eingereicht und liegt dem Bauamt zur Prüfung vor. ';

/** Sends the message that compacts the chat and returns the status row. */
async function compactingChat(
  { page }: PrMediaContext,
  language: 'de' | 'en',
) {
  const key = `${language}-${Date.now()}`;
  const superAdmin = await request.newContext({ baseURL: config.apiURL });
  await login(superAdmin, 'admin@demo.local', 'admin');
  const model = await createLanguageCatalogModel(superAdmin, {
    name: `pr-media-compaction-${key}`,
    displayName: 'Kompaktierung',
    contextWindowSize: 5_000,
  });
  await superAdmin.dispose();

  const api = await request.newContext({
    baseURL: config.apiURL,
    storageState: await page.context().storageState(),
  });
  const permitted = await permitLanguageModel(api, model.id);
  const thread = await createEmptyThread(api, permitted.id);
  // The mock model holds this chat's summary back for 10 seconds.
  await sendThreadMessage(
    api,
    thread.id,
    `E2E slow compaction. Bitte prüfe den Vorgang: ${SENTENCE.repeat(22)}`,
  );
  await sendThreadMessage(
    api,
    thread.id,
    `Hier ist die Stellungnahme des Ordnungsamts: ${SENTENCE.repeat(22)}`,
  );
  await api.dispose();

  await page.addInitScript((lng) => {
    localStorage.setItem('ayunis-language', lng);
  }, language);
  await page.goto(`/chats/${thread.id}`);
  await page
    .getByTestId('input')
    .fill(`Was ist der nächste Schritt? ${SENTENCE.repeat(18)}`);
  await page.getByTestId('send').click();
  return page.getByTestId('chat-compaction-status');
}

export default [
  {
    name: 'compaction-status-de',
    path: '/chat',
    viewports: ['desktop', 'mobile'],
    waitFor: (context) => compactingChat(context, 'de'),
  },
  {
    name: 'compaction-status-en',
    path: '/chat',
    viewports: ['desktop'],
    waitFor: (context) => compactingChat(context, 'en'),
  },
] satisfies PrMediaScene[];
