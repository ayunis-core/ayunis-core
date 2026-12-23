# Ayunis chat

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the canonical Web-derived
experience, host-boundary ownership, dependency rules, and parity baseline.

Hosts render the chat's four screens, `NewChat`, `Conversation`, `History`
and the embedded `NewChatComposer`, from `@ayunis/chat/surface`, each with a
`ChatConfig`, and own only the frame around them. They import
`@ayunis/chat/surface.css`, `@ayunis/chat/markdown.css` and
`@ayunis/chat/composer.css` through their Tailwind stylesheet. The
[public API](#public-api) lists the other entry points, each with the host
need it serves.

The configured composer inside `Conversation`, `NewChat` and
`NewChatComposer` renders the canonical Web-derived toolbar, model picker,
anonymous button, upload menu with the audio picker, prompt recall,
paste/drop handling, voice input, send/stop lifecycle, attachment chips, and
the academy, unavailable-model and provider-fault notices. It has no slots.

Signed-in task panes use `CompactChat` from the same entry point. Supply a
chat client, a principal/session key, end and sign-out
callbacks, new-chat content, and an outer frame. The package owns the query
client, in-memory drafts, run lifecycle, screen selection, errors and
first-message handoff. The frame places the canonical screen using
`renderScreen` and can supply typed tool and card registrations or events.
`onThreadCreating` captures the host's context synchronously at send. Its
completion callback receives the prepared thread ID or `undefined` when the
start fails or is stopped. A host can observe the thread opening and apply its
own platform navigation policy through the pane's typed controls.

Tool cards are registered by tool name (`@ayunis/chat/tool-cards`). A
registration can also supply an action label, mark a tool as creating an
artifact, or group successive operations on the same artifact by family.
An action with a `failedLabelKey` opts the tool into a failed state: a call
whose result is an error (or matches `isLegacyFailure`, for results stored
before errors were recorded) shows that label with an error icon, and its card
gets the `failure` with the stored error code. Other tools show failed calls
like finished ones.
Cards receive the tool call, its result, streaming state and an optional
`onOpenArtifact` callback. The host decides how to open an artifact.
Calls held for the user's confirmation get the package's confirmation card
instead: `request_environment` the remote-environment card (name and what the
environment offers, from `GET /accessible-environments`, without "Always
allow"), every other call the generic card.

## ChatClient

The chat reaches the backend only through the `ChatClient` the host passes in
(`ChatConfig.client`, `CompactChat`'s `session.client`): threads, messages and
their images, runs (send, follow, cancel and the runs in progress), sources
and uploads, citations, PII unmask, transcription, speech, and the session's
models, modes, chat-start defaults, feature toggles, academy status,
embedding flag and accessible remote environments. Its types are the generated DTOs of
`@ayunis/api-client/schemas`. It also names the React Query keys of the chat's
data (`keys`), which the package caches it under.

`createUserChatClient` from `@ayunis/chat/user-client` is the client of the
signed-in user, on the transport the host configured with
`configureApiTransport`. It is the only package code that imports generated
endpoints, the transport or the uploader, and it keeps the generated query
keys, since Web refreshes the chat's thread, run and source caches by them.
`deps:check` rejects any other import from `@ayunis/api-client` than
`/schemas` outside it, except for the new chat's Web-only unread hooks
(`screens/new-chat/api/use-unread-*.ts`) until AYC-2693 moves them to the
frontend. Tests and the test host may import it, and they build it on a
stand-in transport rather than mocking requests.

`@ayunis/chat/runs` provides the session's run lifecycle, created on a
client's `runs`, and the run endpoint contract. Authentication recovery, cache
refreshes, analytics, and notifications stay with the host.

## Structure

`src` follows the frontend's Feature-Sliced Design, with the layers that apply
to a library (no `app/`, routes or layouts):

| Layer      | Slices                                                                                                                                                                                                                       |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `screens`  | `new-chat` (`NewChat`, `NewChatComposer`), `conversation`, `history`                                                                                                                                                         |
| `widgets`  | `composer`, `conversation-header`, `timeline`, `message-list`, `history-list`                                                                                                                                                |
| `features` | `attachments`, `voice`, `read-aloud`, `citations`, `pii-reveal`, `thread-actions` (rename/delete), `workspaces` (move to workspace, picker, icons), `model-presentation`, `notifications`                                    |
| `shared`   | `api` (`ChatClient`, its provider and the data hooks on it), `config` (`ChatConfig`), `model` (registries, workspace type), `lib` (run lifecycle, stream, reconciliation, Markdown plugins), `ui` (Markdown, links, dialogs) |

Send and stop live in the `composer` widget, over the run lifecycle in
`shared/lib`. Inside a slice, files sit in the frontend's segments: `ui/`, `model/`, `api/`
and `lib/`. Only the package entry points (`src/*.ts`, listed below) sit at
the root of `src`, next to the screens' type test; `src/user-client` holds the
user adapter, and `src/test-host` the neutral test host and the test setup.

Files import each other through the package's private `#/` alias (the
`imports` field of `package.json`, like the frontend's `@/`), with the file
extension, or through `./` within a folder. `.dependency-cruiser.cjs` enforces
the frontend's layer rules in `deps:check` (pre-commit and CI):

- a layer imports only from layers below it (`screens` → `widgets` →
  `features` → `shared`);
- another slice is reached only through its `index.ts`;
- the entry points reach slices through their `index.ts`, and no layer
  imports an entry point;
- no circular dependencies and no host imports;
- `@ayunis/api-client` only through `/schemas`, outside the user adapter, and
  nothing imports the user adapter but its entry point.

## ChatConfig

Each surface describes itself with one `ChatConfig`:

- `sessionKey`: changes when the authenticated principal changes.
- `client`: the [`ChatClient`](#chatclient), e.g. `createUserChatClient()`.
- `layout`: `'page'` or `'narrow'`. It never changes which features show; the narrow layout
  keeps the desktop model-picker hierarchy at pane width.
- `drafts`: principal-scoped `ChatDraftStorage`; in memory by default.
- `acquireMicrophone`: optional host device access for dictation. The chat
  owns recording and transcription. Returning `null` ends the attempt without
  recording. By default the chat uses the browser microphone directly.
- `knowledgeBases`, `integrations`, `skills`: surface-specific data. A feature
  shows when its data is passed and is absent, with no requests, otherwise.
  Hosts load the menu items themselves and keep the attached or selected items.
- `workspaces` (the new chat's workspace picker, with the host keeping
  `selected`; Move to workspace in the header menu; `create` opens the host's
  own creation), `skills.pinned` (the new chat's pinned skills),
  `productUpdates` (the unread tabs under the new chat's composer: a tab per
  notification type with unread ones, plus product updates when
  `releaseNotes` is passed), `onboarding` (the new chat's onboarding hint for
  the user's stage, and the full-screen welcome's greeting and video for the
  `welcome` stage), `favorites` (the pin), `artifactPanel` (its header
  button), `contextHint` (the summary before the first message and the action
  that opens it), `trail` (the breadcrumbs before the title, as navigation
  targets) and `newChat` (a New chat button in the header): conversation
  features shown only when their data is passed.
- `toolCards` and `clientTools`: the rich-card and client-tool registries. The
  package registers one card itself: `ask_user` (`features/ask-user`), a
  question card whose answer it posts as the call's result; while one waits, a
  message sent from the composer is posted as its answer instead. Host cards
  hand their call back the same way with `useToolCallResult` from
  `@ayunis/chat/tool-cards`: the result they post resumes the run that ended
  on the call (Web's skill and routine cards report what the user confirmed).
- `events`: `onNewChat` (the notices' and the empty history's New chat
  action), `onThreadStarted` (a
  new chat was started; the host opens it), `onNavigate` and `hrefFor` (links
  that leave the chat: the academy, the trail, a chat's origin, a cited
  recording, and the unread notifications and product updates; without
  `onNavigate` the academy, origin and recording links are not shown;
  `hrefFor` also gives a history row's chat its address),
  `onOpenArtifact`, `onThreadState` (the chat's live messages and masks),
  `onThreadDeleted`, `onRunError`, `onRunSettled`, `observeRun`,
  `onMessageCopied`, `onCodeCopied`, `onUnauthorized` and `onError`.
- `tourTargets`: `data-tour` names the package puts on its composer, upload,
  voice, send, model and anonymous controls, the workspace picker and the
  pinned skills.

The config carries no UI: no `ReactNode`, component or render function, in
`ChatConfig` or in the props of the screens. The tool-card and client-tool
registries are the exceptions the contract names: they register a tool's
card by name. `screen-props-carry-no-ui.test.ts` fails the package
`typecheck` when a field that can hold UI is added. A feature shows when its
data is passed; there are no on/off flags.

The composer fetches its shared data itself through the config's `client`
and the host's `QueryClientProvider`: permitted models
and modes, the default selection and chat-start defaults, the embedding and
academy status, the `voiceEnabled` flag, thread uploads with their progress,
source removal, and transcription. Composer errors are shown as toasts.

## NewChat

Render `NewChat` from `@ayunis/chat/surface` with the surface's `ChatConfig`,
its `content` and the session's run `lifecycle`. `content` is strict data: a
`greeting` (`title`, optional `subtitle`) and `starterPrompts` (`label`,
`prompt`), each sending its prompt as the first message. `draftKey` keeps the
unsent message, and a start in progress, under a key (Outlook: per email);
`prefill` opens the screen with a model, a message or files, e.g. from a link.

The package renders the greeting, the starters, the composer with its lift and
backdrop, the academy notice (for a user without the certificate), the privacy
hint and the disclaimer, plus the workspace picker, pinned skills, unread tabs
and onboarding hint when their data is passed. In the `page` layout, the
`welcome` stage opens a full-screen curtain over the app (greeting, then the
admin's org setup when the host passes `orgSetup`: the models to make
available and whether they get memory, each step saved through the host's
callbacks and kept on screen when saving fails; then the host's welcome video,
then a short "get to know each other" title) that
starts the welcome chat as it leaves; skipping it only closes it, so it
returns on the next visit while the stage lasts. Starting a profile chat from
the hint plays the same title first. It fills the rest of its
positioned, column-flex parent, so the host places its page header above it
in the same frame.

Sending starts the chat: the package creates it (with the selected workspace,
or an onboarding origin), uploads its files, attaches the passed knowledge
bases and integrations, and hands the first message to the lifecycle, held
while the files process. Creation uses the generated create-thread mutation
key and settles once the chat can take its message. Failures are shown as
toasts. Then `events.onThreadStarted` reports the chat; its `settled` promise
resolves once the new chat's settle animation has played (`true`) or after the
user stopped the start (`false`), so a host can open the chat at once or after
settling. The screen stays settled until the host replaces it. `stopChatStart`
stops a draft's start in progress, e.g. when the host navigates away.

`NewChatComposer` is the composer alone, for a page that embeds one: it starts
the chat the same way, with a fixed `workspaceId` and `origin`, and without
settling.

## Conversation

Render `Conversation` from `@ayunis/chat/surface` with the surface's
`ChatConfig` and a `threadId`. The package loads the thread (polling while a
file processes), the server's runs in progress, file-processing progress and
citations through the config's `client`, and renders the whole screen:

- the header with the title, the anonymous badge, the ⋮ menu with Rename and
  Delete, the sidebar toggle when the chat sits inside a `@ayunis/ui`
  `SidebarProvider`, and the controls of the passed optional data. `layout:
'narrow'` keeps the header on one row;
- the timeline with copy, editing a sent prompt (a dialog that saves the
  new text through `PATCH /threads/:threadId/messages/:messageId`, stays
  open until it was saved and is not offered while an answer runs; the
  answers stay as they are), regenerating the last answer (it leaves the
  chat at once, `regenerate` on `POST /runs/send-message` answers the last
  prompt anew, and the stored chat is read again once the run ended, so an
  answer the server kept comes back; not offered while an answer runs or a
  file processes), read aloud (following the instance's
  `readAloudEnabled`), message images loaded through the client,
  routine nudges, the citation dialog, PII reveal through the unmask endpoint,
  the response-start orb, the per-file processing rows, and the compaction
  status, which takes the orb's place while the run summarizes the chat's
  older history;
- the composer. A sent message leaves the composer at once and shows as
  pending; one that fails comes back into it. While a file of the chat is
  processing, a message waits for it and Stop takes it back. A host can keep
  waiting messages beyond a reload with the lifecycle's `waitingMessages`
  storage.

Pass `Conversation` the same run `lifecycle` as `NewChat`, so it takes over a
new chat's first message; otherwise the conversation owns one per
`sessionKey`. Use
`onRunSettled` to refresh host caches, including for turns that finish after
the user navigates away, and `observeRun` for host analytics, authentication
recovery and translated transport errors. The package remains the only owner
of run execution, event routing, cancellation, reattach, and first-message
handoff. The package exports compact Office-host translations for narrow
add-ins; Office hosts compose them with surface-specific overlays. Web keeps
its richer product-page resources. Every host imports the package styles
through its Tailwind stylesheet.

Client tools can register an executor, a custom card, or both by tool name.
The shared lifecycle coordinates execution and routes results to the run.
The host supplies the executor invocation and its context. An invocation
returns the result text, or the text with images (`ClientToolOutput`), which
go with the result to the model for that continuation only. Web registers
`check_artifact` this way.

An action outside the chat, such as the Web artifact panel's "Have the
assistant fix it", sends a message through the open conversation with
`lifecycle.requestMessage(threadId, text)`. The conversation handles it like a
typed message; it returns false when that chat is not open or cannot send
right now (an answer running, files uploading).

## History

Render `History` from `@ayunis/chat/surface` with the surface's `ChatConfig`
and `onSelect`, which opens a chat. The package loads the user's chats a page
(20) at a time through the config's `client` and renders the list, its loading,
error (with retry) and empty states, and the pagination. The request names no
surface: the session decides whose and which surface's chats come back, so an
Outlook token lists only Outlook chats and the web app only its own.

Each row links to its chat (`events.hrefFor` with `{ kind: 'thread' }` when
the host has addresses, so it can open in a new tab) and offers Delete, with
a confirmation and toasts; the pin and Move to workspace show when
`favorites` and `workspaces` are passed, and favorites come first. Renaming
happens in the conversation's header; the history lists the new title.
Deleting the last chat of the last page goes back a page.

`search` lists only the chats matching it, `workspaceIds` only those filed
under any of these workspaces. `pagination` lets the host keep the page, e.g.
in its URL; otherwise the history keeps it and starts over when the search or
filter changes. `onEmptyChange` reports when the user has no chats at all
(a search or filter without matches shows the "no matching chats" state),
so the host can frame the empty state as a full-screen message. Pass the
session's run `lifecycle`, as to `Conversation`, so deleting a chat stops its
run. `chatHistoryQuery(client, { search, workspaceIds, page })` is the page's
query, e.g. for a route loader to prefetch.

## NewChatComposer

`NewChatComposer` is the fourth public screen: a new chat's composer alone,
for a host page that embeds one (Web's workspace, notification, release-note
and empty-state pages). It follows the same rules as the other three: a
`ChatConfig` (the composer's part of it) and typed data (`workspaceId`,
`origin`, `initialModel`, `placeholder`), no UI.

## Test host

`src/test-host` renders `NewChat`, `Conversation`, `History` and
`NewChatComposer` from a `ChatConfig` alone, with the user client against a
stand-in backend on the configured API transport. It covers sending and streaming, Stop, rejoining a
run in progress, switching chats mid-stream, completing a registered client
tool, renaming and deleting, and the history's pages. It runs with the
package's `test` script in CI.

## Public API

`exports` lists only what hosts use. Everything else under `src` is internal.

| Entry point                                                | Exports                                                                                                                                                                                                           | Why a host needs it                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@ayunis/chat/surface`                                     | The four screens and their props, `ChatConfig` and its types, the `ChatClient` types, `createClientToolRegistry`, `chatHistoryQuery`, `stopChatStart`, `useContentScrollHeader`                                   | Every surface renders the screens from a `ChatConfig`; Outlook registers its client tools and stops a draft's start when leaving, Web prefetches the history in its route loader, and both frame their own pages with the scroll header                                                                                                                                                                           |
| `@ayunis/chat/user-client`                                 | `createUserChatClient`                                                                                                                                                                                            | Web, Outlook and Excel connect the chat to the signed-in user's API                                                                                                                                                                                                                                                                                                                                               |
| `@ayunis/chat/surface.css`, `markdown.css`, `composer.css` | The screens' styles                                                                                                                                                                                               | Hosts load the package styles through their Tailwind stylesheet                                                                                                                                                                                                                                                                                                                                                   |
| `@ayunis/chat/runs`                                        | `createChatRunLifecycle`, the run endpoint and observer types, `latestToolMessages`, `listClientToolCalls`                                                                                                        | A host owns the session's lifecycle, which `NewChat` and `Conversation` share for the first-message handoff, and types its `observeRun`; Outlook reads tool calls for its mail tools                                                                                                                                                                                                                              |
| `@ayunis/chat/tool-cards`                                  | `createToolCardRegistry`, `ToolCallFailure`, `ToolCardProps`, `ToolCardRegistration`                                                                                                                              | Hosts register their rich tool cards (`ChatConfig.toolCards`)                                                                                                                                                                                                                                                                                                                                                     |
| `@ayunis/chat/markdown`                                    | `Markdown`, `CodeBlock`, `PiiText`, the PII mask, speaker and source citation providers, `SpeakerName`, `resolvePiiTokens`, `resolveSpeakerTokens`, `SPEECH_TEXT_ATTRIBUTE`, `SUGGESTED_SPEAKER_MARKER_ATTRIBUTE` | Web's Markdown widget renders chat tool cards, notifications, release notes, recordings and diagrams, and its exports resolve PII tokens; Web's recording page names speakers in the summary (`{{speaker:N}}`) and transcript, marks AI-suggested names with a sparkle its summary copy leaves out, and offers renaming through the speaker provider's edit request; Outlook's draft widget shows PII-masked text |
| `@ayunis/chat/composer`                                    | `ProcessingGlow`, `ChatDraftStorage`, `createMemoryChatDraftStorage`                                                                                                                                              | Web's form fields show the composer's processing glow; Outlook keeps drafts per email                                                                                                                                                                                                                                                                                                                             |
| `@ayunis/chat/i18n`                                        | Compact German and English resources for package screens in narrow Office hosts                                                                                                                                   | Outlook, Excel, and later Office hosts share the same screen copy and compose only their surface-specific overlays                                                                                                                                                                                                                                                                                                |
| `@ayunis/chat/history`                                     | `ChatHistoryEntry`, `RenameThreadDialog`                                                                                                                                                                          | Web's chat lists outside the chat (sidebar, workspace and routine chats)                                                                                                                                                                                                                                                                                                                                          |
| `@ayunis/chat/model-presentation`                          | Model modes, provider flags, model and mode info cards, tier stars, the fault indicator and the academy notice                                                                                                    | Web's model settings, model catalogue, and routine and default-model fields present models as the chat does                                                                                                                                                                                                                                                                                                       |
| `@ayunis/chat/new-chat`                                    | `NewChatBackdrop`                                                                                                                                                                                                 | Web shows the new chat's backdrop on the page that replaces it without a model                                                                                                                                                                                                                                                                                                                                    |
| `@ayunis/chat/notifications`                               | `NotificationTypeIcon`, `formatUnreadCount`                                                                                                                                                                       | Web's inbox and sidebar show notifications as the new chat's unread tabs do                                                                                                                                                                                                                                                                                                                                       |
| `@ayunis/chat/upload-policy`                               | The accepted file types, size limits and `oversizedDocumentLimit`                                                                                                                                                 | Web's file handlers and recording uploads apply the chat's upload policy                                                                                                                                                                                                                                                                                                                                          |
| `@ayunis/chat/source-errors`                               | `getSourceProcessingErrorReason`                                                                                                                                                                                  | Web's knowledge-base documents and recordings explain a processing failure as the chat does                                                                                                                                                                                                                                                                                                                       |
| `@ayunis/chat/workspaces`                                  | `WorkspaceIcon`, the workspace appearance catalogue, `WorkspacePickerMenuWithCreate`                                                                                                                              | Web's workspace pages, dialogs and sidebar show workspaces as the chat does                                                                                                                                                                                                                                                                                                                                       |

The package exports no slot, render override or composer replacement; hosts
frame the screens and resolve navigation in `events`.
