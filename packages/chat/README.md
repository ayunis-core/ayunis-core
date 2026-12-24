# Ayunis chat

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the canonical Web-derived
experience, host-boundary ownership, dependency rules, and parity baseline.

Hosts mount the chat's session runtime, `ChatRuntimeProvider` from
`@ayunis/chat/engine`, once at their app or pane root, and render the chat's
four screens, `NewChat`, `Conversation`, `History` and the embedded
`NewChatComposer`, from `@ayunis/chat/surface` inside it, each with a
`ChatConfig`. They own only the frame around the screens. They import
`@ayunis/chat/surface.css`, `@ayunis/chat/markdown.css` and
`@ayunis/chat/composer.css` through their Tailwind stylesheet. The
[public API](#public-api) lists the other entry points, each with the host
need it serves.

The configured composer inside `Conversation`, `NewChat` and
`NewChatComposer` renders the canonical Web-derived toolbar, model picker,
anonymous button, upload menu with the audio picker, prompt recall,
paste/drop handling, voice input, send/stop lifecycle, attachment chips, and
the academy, unavailable-model and provider-fault notices. It has no slots.

Signed-in task panes use `CompactChat` from the same entry point, inside a
`ChatRuntimeProvider` keyed by the session. Supply a principal/session key,
end and sign-out callbacks, new-chat content, and an outer frame. The package
owns the pane's query client, screen selection and errors, and resets the
session's runtime when the session ends. The frame places the canonical
screen using `renderScreen` and can supply typed tool and card registrations
or events. `messageContext` captures the host's context, such as the open
email, whenever the user sends; the client tools of that message's run
receive it. Leaving the new chat for History or a new chat stops a chat
still being created. A host can observe the thread opening and apply its own
platform navigation policy through the pane's typed controls.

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

The chat reaches the backend only through the `ChatClient` the host passes to
its `ChatRuntimeProvider`: threads, messages and their images, runs (send,
follow, cancel and the runs in progress), sources and uploads, citations, PII
unmask, transcription, speech, and the session's models, modes, chat-start
defaults, feature toggles, academy status, embedding flag, accessible remote
environments and capabilities. Its types are the generated DTOs of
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

The client also says what the session may use (`session.capabilities`):
uploading documents, voice, read aloud, and whether there is more than one
model to choose from. `createUserChatClient` derives them from what the
backend already returns: a token's surface scopes on `/auth/me` (none for a
browser session, which may use everything the user may), the feature
toggles, the permitted models and the embedding flag. `useCapabilities`
reads them; the composer's upload and voice controls and read aloud follow
them. Without the scopes they are unknown and withheld; a source that fails withholds only what it decides.

`@ayunis/chat/runs` provides the run endpoint and observer contract.
Authentication recovery, cache refreshes, analytics, and notifications stay
with the host.

## Engine

`@ayunis/chat/engine` is the chat without UI. `createChatRuntime(client,
{ drafts, waitingMessages })` makes a signed-in session's runtime: every run
of the session (send, stream, stop, rejoin, client tools and their deferred
results), the new chats being created, and the drafts, in memory unless the
host passes a principal-scoped `ChatDraftStorage`. `reset()` ends all of it.
The session also raises notices (`runtime.notices`): what failed where no
view may be open any more, such as an upload that fails after the user left
its chat, a new chat that could not be created, an edit that was not saved.
The engine shows nothing itself; the host mounts the notice outlet,
`Notices.Outlet` from `@ayunis/chat/ui`, once inside its
`ChatRuntimeProvider`, and it shows them as toasts.
`ChatRuntimeProvider` puts it in context: with `client`, it creates the
runtime and ends it when it unmounts; with `runtime`, the host also drives it
outside React (Web resets it on sign-out and stops or reads runs from the
sidebar). Key it by the principal. Views open and close without ending runs.

`ThreadProvider threadId={id | null}` scopes what is below it to one thread
of the session; `null` is a new chat. `useThread` reads it: a new chat's
status (`idle`, `creating` while the chat, its files and resources are set
up, `created` once its first message is on its way), a chat while it loads,
or a loaded chat with its live messages, masks, title, run state, the message
on its way and its actions (stop, regenerate, tool-call decisions, tool
results). `useComposer` is the thread's composer: its draft and send and
stop, and for a new chat its start options. `useHistory` pages through the
session's chats; `useCapabilities` reads what the session may use.

A new chat's first send creates the chat with the composer's start options
(`thread` options passed to the client as they are, such as a workspace or
origin, and the knowledge bases and integrations to attach), uploads its
files, attaches the resources, and sends the message there, held while the
files process. The session holds that start, so it goes on when the scope
closes; `onThreadCreated` reports the chat and the host opens it, where the
thread scope of that chat reads the run from its start. Stop withdraws the
start: it stops creating the chat, or cancels its first message's run. The
`messageContext` of a `ThreadProvider` is captured when the user sends and
reaches the client tools of that message's run (`onBeginRun`), also for a
new chat's first message when the host context changed while the chat was
being created.

`.dependency-cruiser.cjs` keeps the engine free of UI: `src/engine` imports
no layer, no compact chat, nothing from `@ayunis/ui` (not even its toast) and
no stylesheet. The UI reaches the engine only through its entry point,
`src/engine/index.ts`.

## UI parts

`@ayunis/chat/ui` holds the parts a conversation is composed from. They read
the thread of the surrounding `ThreadProvider` rather than props, take a
`className`, and expose their state as `data-*` attributes. A part renders
nothing when the session lacks its capability or the message lacks what it
acts on.

- `Thread.Root` frames the thread and provides what the parts below it
  share: the masked values and their reveal, the cited sources and their
  dialog, how far the user scrolled, and the tool cards (`toolCards`, the
  `clientTools` registry's cards, and the package's question card). Its
  `events` are the host's: `onOpenArtifact`, `onMessageCopied`,
  `onCodeCopied`, and `onNavigate`/`hrefFor` for a cited recording.
- `Thread.Viewport` scrolls the messages and follows the latest one until
  the user scrolls up; `Thread.Header` lies over its top
  (`data-scrolled`); `Thread.Footer` stays below it, with
  `Thread.ScrollToBottom` inside showing the jump to the latest message.
- `Thread.Messages` renders each message in its own scope, then the prompt
  on its way, the files it waits for and the start of the answer.
  `components` replaces how a `UserMessage`, `AssistantMessage` or
  `SystemMessage` (a routine's reminder) is composed; the defaults are the
  chat's own. `useMessage` tells a composition which message it renders,
  e.g. the user's first prompt. `Thread.Empty` shows its children while the
  thread has no message.
- `Message.Root`, `.Content` (a prompt's text, an answer's timeline, a
  reminder's notice), `.Attachments` (a prompt's images) and `.Status` (the
  response-start orb, or the compaction status while the chat compacts).
- `MessageActions.Root` and `.Copy`, `.Edit`, `.Regenerate` (only the last
  answer) and `.ReadAloud` (only with the session's read-aloud capability).
- `ToolCall` shows a call with its registered card, or its confirmation
  card; `Markdown`, `Citation` and `PiiText` render text as the chat does.
- `Notices.ProviderFault` and `Notices.UnavailableModel` warn about the
  thread's model, `Notices.AcademyGate` about a missing academy
  certificate. `Notices.Outlet` shows the session's notices; the host
  mounts it once at its root, inside the `ChatRuntimeProvider`.
- `Composer.Root` is the composer of the surrounding thread: a new chat's
  (the user picks its model and anonymous mode, files wait for the chat) or
  an existing chat's (both fixed, files upload to the thread). It takes
  `skillId`, a new chat's `initialModel` and `startOptions`. Inside it,
  `Composer.Frame` (the card), `.Attachments` (files with their upload
  state, the `knowledgeBases` and `integrations` it is given, the images),
  `.Input` (prompt recall, paste, Enter to send), `.Toolbar` with
  `.ToolbarGroup` and `.ToolbarEnd`, `.AddAttachment` (files only with the
  session's upload capability, images only for a model that reads them;
  `children` add menu items), `.Anonymous`, `.ModelPicker`
  (`modelList="submenu"` keeps the models under "More models" in a narrow
  pane), `.Voice` (only with voice) and `.Send` (Stop while sending).
  Files dropped on or pasted into the root attach to the message. The
  model picker shows also with a single model, as before; the session's
  `modelChoice` capability is there for a later product decision.
- `NewChat.Root` is a new chat: the thread scope without an ID, with
  `layout`, `draftKey`, `messageContext` and `onThreadCreated`, which in
  the `page` layout waits until the new chat has settled. It settles from
  the first send until the created chat replaces it. Inside it,
  `NewChat.Backdrop`, `.Stage` (the lift and the settle), `.Greeting`,
  `.Starters` with `.Starter prompt`, `.ComposerStack` (with the
  disclaimer while settling) and `.Dock` (with the privacy hint).
  `useNewChat` reads its layout, whether it settles, the composer's
  selection and a handle on the composer.
- `History.Root` pages through the session's chats (`search`,
  `workspaceIds`, `pagination`, `onSelect`, `hrefFor`, `onEmptyChange`,
  `onThreadDeleted`). Inside it, `History.Loading`, `.LoadError`,
  `.Empty` (with `onNewChat`), `.List` (`order`, and each chat's
  composition as `children`, `History.Item` by default) and
  `.Pagination`. `History.Item` links to the chat and offers Delete;
  its `children` add actions, which read their chat with `useHistoryItem`.

The package's screens, and with them `CompactChat`, are composed from
these parts.

## Structure

`src` follows the frontend's Feature-Sliced Design, with the layers that apply
to a library (no `app/`, routes or layouts):

| Layer      | Slices                                                                                                                                                                                    |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `screens`  | `new-chat` (`NewChat`, `NewChatComposer`), `conversation`, `history`, `composer` (the screens' composer from the parts, configured by `ChatConfig`)                                       |
| `parts`    | `thread` (`Thread`, `Message`, `MessageActions`), `composer`, `new-chat`, `history`, `notices`, `text` (`PiiText`): the [UI parts](#ui-parts)                                             |
| `widgets`  | `composer`, `conversation-header`, `timeline`, `message-list`, `history-list`                                                                                                             |
| `features` | `attachments`, `voice`, `read-aloud`, `citations`, `pii-reveal`, `thread-actions` (rename/delete), `workspaces` (move to workspace, picker, icons), `model-presentation`, `notifications` |
| `shared`   | `config` (`ChatConfig`), `model` (registries, workspace type), `lib` (Markdown plugins, UI helpers), `ui` (Markdown, links, dialogs)                                                      |

Below the layers, `src/engine` holds the [engine](#engine): `client`
(`ChatClient` and the session data hooks), `runtime`, `runs` (run lifecycle,
stream, reconciliation), `tools` (client-tool dispatch), `thread` (the thread
scope and the conversation's run), `start` (new chats), `composer`,
`drafts`, `history` and `capabilities`. Every layer may import it. Inside a
slice, files sit in the frontend's segments: `ui/`, `model/`, `api/`
and `lib/`. Only the package entry points (`src/*.ts`, listed below) sit at
the root of `src`, next to the screens' type test; `src/user-client` holds the
user adapter, and `src/test-host` the neutral test host and the test setup.

Files import each other through the package's private `#/` alias (the
`imports` field of `package.json`, like the frontend's `@/`), with the file
extension, or through `./` within a folder. `.dependency-cruiser.cjs` enforces
the frontend's layer rules in `deps:check` (pre-commit and CI):

- a layer imports only from layers below it (`screens` → `parts` →
  `widgets` → `features` → `shared`), and the engine imports none of them;
- the layers reach the engine only through `src/engine/index.ts`;
- another slice is reached only through its `index.ts`;
- the entry points reach slices through their `index.ts`, and no layer
  imports an entry point;
- no circular dependencies and no host imports;
- `@ayunis/api-client` only through `/schemas`, outside the user adapter, and
  nothing imports the user adapter but its entry point.

## ChatConfig

Each surface describes itself with one `ChatConfig`:

- `sessionKey`: changes when the authenticated principal changes.
- `layout`: `'page'` or `'narrow'`. It never changes which features show; the narrow layout
  keeps the desktop model-picker hierarchy at pane width.
- `messageContext`: the host's context of a message, captured when the user
  sends; the run's client tools receive it.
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
  action), `onThreadCreated` (a new chat's first message created the chat;
  the host opens it), `onNavigate` and `hrefFor` (links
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

The composer fetches its shared data itself through the session's client
and the host's `QueryClientProvider`: permitted models
and modes, the default selection and chat-start defaults, the embedding and
academy status, the `voiceEnabled` flag, thread uploads with their progress,
source removal, and transcription. The engine's errors reach the user
through the host's notice outlet; the composer's own (an image too large,
dictation failed) are toasts.

## NewChat

Render `NewChat` from `@ayunis/chat/surface` with the surface's `ChatConfig`
and its `content`. It is a new-chat thread scope (`ThreadProvider
threadId={null}`) of the surrounding session. `content` is strict data: a
`greeting` (`title`, optional `subtitle`) and `starterPrompts` (`label`,
`prompt`), each sending its prompt as the first message. `draftKey` keeps the
unsent message under a key;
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

Sending starts the chat as the [engine](#engine) describes, with the
selected workspace, or an onboarding origin, and the passed knowledge bases
and integrations. Failures are shown as toasts. The screen settles while the
chat is created and its first message is on its way, and stays settled until
the host replaces it. `events.onThreadCreated` then reports the chat: in the
`page` layout once the settle animation has played, in the `narrow` layout
at once. Stop withdraws the start and keeps the message in the composer; a
stopped start is never reported.

`NewChatComposer` is the composer alone, for a page that embeds one: it starts
the chat the same way, with a fixed `workspaceId` and `origin`, and reports it
without settling.

## Conversation

Render `Conversation` from `@ayunis/chat/surface` with the surface's
`ChatConfig` and a `threadId`. It is the thread scope of that chat in the
surrounding session. The package loads the thread (polling while a file
processes), the server's runs in progress, file-processing progress and
citations through the session's client, and renders the whole screen:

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
  waiting messages beyond a reload with the runtime's `waitingMessages`
  storage.

The conversation of a chat a new chat just created reads its first message's
run from the start. Use
`onRunSettled` to refresh host caches, including for turns that finish after
the user navigates away, and `observeRun` for host analytics, authentication
recovery and translated transport errors. The package remains the only owner
of run execution, event routing, cancellation and reattach. The package exports compact Office-host translations for narrow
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
`runtime.runs.requestMessage(threadId, text)`. The conversation handles it like a
typed message; it returns false when that chat is not open or cannot send
right now (an answer running, files uploading).

## History

Render `History` from `@ayunis/chat/surface` with the surface's `ChatConfig`
and `onSelect`, which opens a chat. The package loads the user's chats a page
(20) at a time through the session's client (`useHistory`) and renders the list, its loading,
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
so the host can frame the empty state as a full-screen message. Deleting a
chat stops its run in the session. `chatHistoryQuery(client, { search,
workspaceIds, page })` is the page's query, e.g. for a route loader to
prefetch.

## NewChatComposer

`NewChatComposer` is the fourth public screen: a new chat's composer alone,
for a host page that embeds one (Web's workspace, notification, release-note
and empty-state pages). It follows the same rules as the other three: a
`ChatConfig` (the composer's part of it) and typed data (`workspaceId`,
`origin`, `initialModel`, `placeholder`), no UI.

## Test host

`src/test-host` renders `NewChat`, `Conversation`, `History` and
`NewChatComposer` in a session's `ChatRuntimeProvider` from a `ChatConfig`
alone, with the user client against a stand-in backend on the configured API
transport. It covers sending and streaming, a new chat's first message
(stopped while created or settling, created after the host left it, and its
send-time context), Stop, rejoining a run in progress, switching chats
mid-stream, completing a registered client tool, renaming and deleting, and
the history's pages. It runs with the package's `test` script in CI.

## Public API

`exports` lists only what hosts use. Everything else under `src` is internal.

| Entry point                                                | Exports                                                                                                                                                                                                                                          | Why a host needs it                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@ayunis/chat/engine`                                      | `createChatRuntime`, `ChatRuntimeProvider`, `ThreadProvider`, `useThread`, `useComposer`, `useCapabilities`, `useHistory`, `chatHistoryQuery`, the `ChatClient` types and `ChatCreatedThread`                                                    | Every surface mounts the session's runtime at its root; Web also drives its runtime from the sidebar and on sign-out, and opens a created chat                                                                                                                                                                                                                                                                    |
| `@ayunis/chat/surface`                                     | The four screens and their props, `ChatConfig` and its types, the `ChatClient` types, `createClientToolRegistry`, `chatHistoryQuery`, `useContentScrollHeader`                                                                                   | Every surface renders the screens from a `ChatConfig`; Outlook registers its client tools, Web prefetches the history in its route loader, and both frame their own pages with the scroll header                                                                                                                                                                                                                  |
| `@ayunis/chat/ui`                                          | `Thread`, `Message`, `MessageActions`, `UserMessage`, `AssistantMessage`, `SystemMessage`, `useMessage`, `Composer`, `NewChat`, `useNewChat`, `History`, `useHistoryItem`, `ToolCall`, `Markdown`, `Citation`, `PiiText`, `Notices`              | A surface composes its own screens from the parts and mounts `Notices.Outlet` at its root; the package's screens use them today                                                                                                                                                                                                                                                                                   |
| `@ayunis/chat/pieces`                                      | Temporary: the workspace picker, pin buttons, Move to workspace, the conversation header and its thread actions menu, the context hint, unread tabs, onboarding hint and welcome, pinned skills, the knowledge base, integration and skill menus | Pieces one surface uses that still live in the package, so Web and Office compose their screens from the parts; AYC-2693 moves them out and removes this entry                                                                                                                                                                                                                                                    |
| `@ayunis/chat/user-client`                                 | `createUserChatClient`                                                                                                                                                                                                                           | Web, Outlook and Excel connect the chat to the signed-in user's API                                                                                                                                                                                                                                                                                                                                               |
| `@ayunis/chat/surface.css`, `markdown.css`, `composer.css` | The screens' styles                                                                                                                                                                                                                              | Hosts load the package styles through their Tailwind stylesheet                                                                                                                                                                                                                                                                                                                                                   |
| `@ayunis/chat/runs`                                        | The run endpoint and observer types, `ClientToolDispatch`, `latestToolMessages`, `listClientToolCalls`                                                                                                                                           | A host types its `observeRun` and its client tools; Outlook reads tool calls for its mail tools                                                                                                                                                                                                                                                                                                                   |
| `@ayunis/chat/tool-cards`                                  | `createToolCardRegistry`, `ToolCallFailure`, `ToolCardProps`, `ToolCardRegistration`                                                                                                                                                             | Hosts register their rich tool cards (`ChatConfig.toolCards`)                                                                                                                                                                                                                                                                                                                                                     |
| `@ayunis/chat/markdown`                                    | `Markdown`, `CodeBlock`, `PiiText`, the PII mask, speaker and source citation providers, `SpeakerName`, `resolvePiiTokens`, `resolveSpeakerTokens`, `SPEECH_TEXT_ATTRIBUTE`, `SUGGESTED_SPEAKER_MARKER_ATTRIBUTE`                                | Web's Markdown widget renders chat tool cards, notifications, release notes, recordings and diagrams, and its exports resolve PII tokens; Web's recording page names speakers in the summary (`{{speaker:N}}`) and transcript, marks AI-suggested names with a sparkle its summary copy leaves out, and offers renaming through the speaker provider's edit request; Outlook's draft widget shows PII-masked text |
| `@ayunis/chat/composer`                                    | `ProcessingGlow`, `ChatDraftStorage`, `createMemoryChatDraftStorage`                                                                                                                                                                             | Web's form fields show the composer's processing glow                                                                                                                                                                                                                                                                                                                                                             |
| `@ayunis/chat/i18n`                                        | Compact German and English resources for package screens in narrow Office hosts                                                                                                                                                                  | Outlook, Excel, and later Office hosts share the same screen copy and compose only their surface-specific overlays                                                                                                                                                                                                                                                                                                |
| `@ayunis/chat/history`                                     | `ChatHistoryEntry`, `RenameThreadDialog`                                                                                                                                                                                                         | Web's chat lists outside the chat (sidebar, workspace and routine chats)                                                                                                                                                                                                                                                                                                                                          |
| `@ayunis/chat/model-presentation`                          | Model modes, provider flags, model and mode info cards, tier stars, the fault indicator and the academy notice                                                                                                                                   | Web's model settings, model catalogue, and routine and default-model fields present models as the chat does                                                                                                                                                                                                                                                                                                       |
| `@ayunis/chat/new-chat`                                    | `NewChatBackdrop`                                                                                                                                                                                                                                | Web shows the new chat's backdrop on the page that replaces it without a model                                                                                                                                                                                                                                                                                                                                    |
| `@ayunis/chat/notifications`                               | `NotificationTypeIcon`, `formatUnreadCount`                                                                                                                                                                                                      | Web's inbox and sidebar show notifications as the new chat's unread tabs do                                                                                                                                                                                                                                                                                                                                       |
| `@ayunis/chat/upload-policy`                               | The accepted file types, size limits and `oversizedDocumentLimit`                                                                                                                                                                                | Web's file handlers and recording uploads apply the chat's upload policy                                                                                                                                                                                                                                                                                                                                          |
| `@ayunis/chat/source-errors`                               | `getSourceProcessingErrorReason`                                                                                                                                                                                                                 | Web's knowledge-base documents and recordings explain a processing failure as the chat does                                                                                                                                                                                                                                                                                                                       |
| `@ayunis/chat/workspaces`                                  | `WorkspaceIcon`, the workspace appearance catalogue, `WorkspacePickerMenuWithCreate`                                                                                                                                                             | Web's workspace pages, dialogs and sidebar show workspaces as the chat does                                                                                                                                                                                                                                                                                                                                       |

The screens export no slot, render override or composer replacement; hosts
frame them and resolve navigation in `events`. The UI parts are composed
instead of configured: their children and `Thread.Messages`' `components`
are how a surface arranges them.
