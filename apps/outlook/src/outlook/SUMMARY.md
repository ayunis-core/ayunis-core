# Outlook add-in

The standalone pane is a Vite app under `apps/outlook`. Its task pane, sign-in
handoff, launch events, and classic event script are served under `/outlook`.
The manifest and `/outlook/taskpane.html` URLs stay stable for installed copies.

- `taskpane.tsx` creates one host-neutral `@ayunis/office-addin` runtime with
  Outlook's client, login path, refresh-token key, and i18n factory. The runtime
  owns session creation, shared API transport configuration, Office.js
  readiness, dialog sign-in, bearer-session restore/refresh/sign-out, and
  display-language synchronization. The shared authentication shell owns the
  canonical brand and signed-out presentation; its signed-in child remains the
  Outlook application boundary. Sign-out and expiry dispose the principal's
  local run state and query cache.
  Canonical chat translation resources come from `@ayunis/chat` and the
  pane's own from `@ayunis/office-addin`; Outlook adds only the mail-draft and
  mail-starter translation overlay it owns.
- `ui/OutlookChatApp.tsx` renders the Office chat pane (`OfficeChatPane` from
  `@ayunis/office-addin/chat-pane`) with the mail greeting, the mail starter
  prompts, the open email as context and the mail tools. The pane owns the
  layout, navigation, history, drafts, sign-out and session cleanup; Outlook
  has none of its own. The pane does not follow the selected email: switching
  emails keeps the current screen, and the pane has one new-chat draft.
  Outlook attaches the open email to every message as its `messageContext`,
  captured when the user sends, so a run acts on no other email, also a new
  chat's first run when the user switched emails while the chat was being
  created.
- `ui/OutlookThreadTools.tsx` gives the pane the open chat's mail tools: it
  follows the chat's messages and masks, and provides the tool bridge the
  draft cards read.
- `lib/watch-outlook-item.ts` relays Outlook's item changes to the mail tools,
  so a draft card stops offering a reply once the pane shows another email.
- `lib/use-standalone-outlook-tools.ts` registers the Office.js executors and
  draft cards. A draft belongs to its original email and can open or fill a reply
  only for that email. The shared lifecycle governs tool execution and results;
  `lib/use-outlook-tool-dispatch.ts` ties each run and call to the email it was
  made for. The panes of a device share which email a chat's runs started on,
  so a reply pane that opens the chat leaves the reading pane's run to it.

The backend surface registry governs framing and API scopes.
`pnpm run build:surfaces` bundles web and Outlook separately for one backend
image to serve. The browser suite lives in `ayunis-core-e2e/tests/outlook`.
