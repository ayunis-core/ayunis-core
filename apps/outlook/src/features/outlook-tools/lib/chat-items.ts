/**
 * The mail each chat is about: the one its runs started on. Kept for the
 * page's lifetime, so a chat reopened after switching chats can tell whether
 * the open mail is still the one it was talking about. A reload forgets it.
 */
const chatItems = new Map<string, string | null>();
// Chats whose latest origin only this pane's memory has: storing it failed.
const unsavedChatItems = new Set<string>();

const CHAT_ITEMS_KEY = 'ayunis.outlook.chatItems';
const DRAFT_SOURCES_KEY = 'ayunis.outlook.draftSources';
const MAX_STORED_CHATS = 500;

function storedByThread(key: string): Partial<Record<string, unknown>> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
    return typeof saved === 'object' && saved !== null && !Array.isArray(saved)
      ? saved
      : {};
  } catch {
    return {};
  }
}

/** Returns whether the value was stored. */
function storeForThread(key: string, threadId: string, value: unknown) {
  const entries = Object.entries(storedByThread(key)).filter(
    ([id]) => id !== threadId,
  );
  entries.push([threadId, value]);
  try {
    localStorage.setItem(
      key,
      JSON.stringify(Object.fromEntries(entries.slice(-MAX_STORED_CHATS))),
    );
    return true;
  } catch {
    // The pane's in-memory associations still work with storage blocked.
    return false;
  }
}

export function rememberChatItem(threadId: string, itemKey: string | null) {
  chatItems.set(threadId, itemKey);
  if (storeForThread(CHAT_ITEMS_KEY, threadId, itemKey)) {
    unsavedChatItems.delete(threadId);
  } else {
    unsavedChatItems.add(threadId);
  }
}

export function chatItemKey(threadId: string): string | null | undefined {
  return chatItems.get(threadId);
}

/**
 * The mail the chat's latest run started on in any pane of this device, such
 * as the reading pane while this one composes the reply. This pane's own
 * record stands in when storage is blocked or missed its latest write.
 */
export function startedChatItemKey(
  threadId: string,
): string | null | undefined {
  if (unsavedChatItems.has(threadId)) return chatItems.get(threadId);
  const stored = storedByThread(CHAT_ITEMS_KEY)[threadId];
  if (typeof stored === 'string' || stored === null) return stored;
  return chatItems.get(threadId);
}

interface DraftSource {
  callId: string;
  itemKey: string | null;
}

function isDraftSource(value: unknown): value is DraftSource {
  return typeof value === 'object' && value !== null && 'callId' in value;
}

/** The compose pane may open in another page, so retain the latest draft's
 * source alongside the thread ID, even if the email associated with the
 * chat later changes. No draft text is stored here.
 */
export function rememberOutlookDraftSource(
  threadId: string,
  callId: string,
  itemKey: string | null,
): void {
  storeForThread(DRAFT_SOURCES_KEY, threadId, { callId, itemKey });
}

export function outlookDraftSource(
  threadId: string,
  callId: string,
): string | null | undefined {
  const source = storedByThread(DRAFT_SOURCES_KEY)[threadId];
  return isDraftSource(source) && source.callId === callId
    ? source.itemKey
    : undefined;
}
