# Outlook add-in

`apps/outlook` holds the entry point (`index.tsx`, `office.ts`), translations, assets
and the signed-in pane UI. Host adapters and tools live in
`features/outlook-mail` (`api/`, `lib/`, `model/`, `tools/` and `ui/OutlookDraftWidget.tsx`); host and tool paths below are relative to that folder.
Only `apps/outlook` may import it (`pnpm deps:check`).

The pane is a build target of one Vite project under `embedded-apps/src/apps/outlook`. Its task pane, sign-in
handoff, launch events, and classic event script are served under `/outlook`.
The manifest and `/outlook/taskpane.html` URLs stay stable for installed copies.

- `taskpane.tsx` creates one host-neutral `shared/office` runtime with
  Outlook's client, login path, refresh-token key, and i18n factory. The runtime
  owns session creation, shared API transport configuration, Office.js
  readiness, dialog sign-in, bearer-session restore/refresh/sign-out, and
  display-language synchronization. The shared authentication shell owns the
  canonical brand and signed-out presentation; its signed-in child remains the
  Outlook application boundary. Sign-out and expiry dispose the principal's
  local run state and query cache.
  Canonical chat translation resources come from the embedded conversation UI; Outlook adds
  only the mail-draft and mail-starter translation overlay it owns.
- `ui/OutlookChatApp.tsx` supplies the session, pane frame, mail greeting
  and starter prompts to `CompactChat`. The chat package owns the signed-in
  cache, drafts, runs, screen selection and thread handoff. Outlook owns the
  frame around the new-chat and history screens, including the Back to start
  and Sign out actions. Back to start and empty History preserve the current
  mail's unsent draft. An explicit New Chat cancels and clears that draft.
  Outlook supplies `CompactChat` with the Office microphone acquirer, which
  requests consent on supported clients and offers a reload on the first grant.
- `lib/pane-item-chats.ts` tracks one chat per email and principal. It matches
  the original email when a reply opens, supports older EWS-keyed associations,
  and captures the mail when navigation begins or the user sends the first
  message. The typed creation event reports the prepared thread ID or a failed
  or cancelled start. Changing email while creation is pending keeps the
  association with the original email and leaves the newly selected mail open.
- `lib/use-standalone-outlook-tools.ts` registers the Office.js executors and
  draft cards. A draft belongs to its original email and can open or fill a reply
  only for that email. The shared lifecycle governs tool execution and results;
  `lib/use-outlook-tool-dispatch.ts` ties each run and call to the email it was
  made for.

The backend surface registry governs framing and API scopes.
`pnpm run build:surfaces` bundles web and Outlook separately for one backend
image to serve. The browser suite lives in `ayunis-core-e2e/tests/outlook`.
