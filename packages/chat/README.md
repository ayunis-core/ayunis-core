# Ayunis chat

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the layers, the ownership
contract between the package and its surfaces, the dependency rules and the
parity baseline.

The package is the chat's **engine** (`@ayunis/chat/engine`) and its
**parts** (`@ayunis/chat/ui`). It ships no screens: every surface composes its
own from the parts, as Web does in `ayunis-core-frontend` and the Office pane
in `packages/office-addin`. A surface mounts the session runtime,
`ChatRuntimeProvider`, once at its app or pane root with `Notices.Outlet`
inside it, then places thread scopes and parts in its own layout. It imports
`@ayunis/chat/ui.css`, `@ayunis/chat/markdown.css` and
`@ayunis/chat/composer.css` through its Tailwind stylesheet. The
[public API](#public-api) lists the entry points, each with the need it
serves.

```tsx
<ChatRuntimeProvider client={createUserChatClient()}>
  <Notices.Outlet />
  <ThreadProvider threadId={threadId}>
    <Thread.Root toolCards={toolCards}>
      <Thread.Viewport>
        <Thread.Messages />
      </Thread.Viewport>
      <Thread.Header>
        <h1>{title}</h1>
        <ThreadMenu.Root onThreadDeleted={leave}>
          <ThreadMenu.Rename />
          <ThreadMenu.Delete />
        </ThreadMenu.Root>
      </Thread.Header>
      <Thread.Footer>
        <Thread.ScrollToBottom />
        <Composer.Root>
          <Composer.Frame>
            <Composer.Input />
            <Composer.Toolbar>
              <Composer.AddAttachment />
              <Composer.ToolbarEnd>
                <Composer.ModelPicker />
                <Composer.Send />
              </Composer.ToolbarEnd>
            </Composer.Toolbar>
          </Composer.Frame>
        </Composer.Root>
      </Thread.Footer>
    </Thread.Root>
  </ThreadProvider>
</ChatRuntimeProvider>
```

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
`/schemas` outside it. Tests and the test host may import it, and they build
it on a stand-in transport rather than mocking requests. A future visitor API
gets its own adapter that returns the same shapes.

The client also says what the session may use (`session.capabilities`):
uploading documents, voice, read aloud, and whether there is more than one
model to choose from. `createUserChatClient` derives them from what the
backend already returns: a token's surface scopes on `/auth/me` (none for a
browser session, which may use everything the user may), the feature
toggles, the permitted models and the embedding flag. `useCapabilities`
reads them; the composer's upload and voice controls and read aloud follow
them. Without the scopes they are unknown and withheld; a source that fails
withholds only what it decides.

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
The engine shows nothing itself; the host mounts `Notices.Outlet` once inside
its `ChatRuntimeProvider`, and it shows them as toasts.
`ChatRuntimeProvider` puts the runtime in context: with `client`, it creates
the runtime and ends it when it unmounts; with `runtime`, the host also drives
it outside React (Web resets it on sign-out and stops or reads runs from the
sidebar). Key it by the principal. Views open and close without ending runs.

`ThreadProvider threadId={id | null}` scopes what is below it to one thread
of the session; `null` is a new chat. `useThread` reads it: a new chat's
status (`idle`, `creating` while the chat, its files and resources are set
up, `created` once its first message is on its way), a chat while it loads
(polling while a file processes), or a loaded chat with its live messages,
masks, title, run state, the message on its way and its actions (stop,
regenerate, tool-call decisions, tool results). Its `events` are the host's
reactions to the chat's runs: `onRunSettled` to refresh host caches, also for
turns that finish after the user left, `observeRun` for analytics,
authentication recovery and translated transport errors, `onThreadState` for
the live messages and masks, `onRunError`, `onUnauthorized` and `onError`.
`useComposer` is the thread's composer: its draft and send and stop, and for
a new chat its start options. `useHistory` pages through the session's chats;
`useCapabilities` reads what the session may use.

A new chat's first send creates the chat with the composer's start options
(`ChatStartOptions`: `thread` options passed to the client as they are, such
as a workspace or an origin, and the knowledge bases and integrations to
attach), uploads its files, attaches the resources, and sends the message
there, held while the files process. The session holds that start, so it
goes on when the scope closes; `onThreadCreated` reports the chat and the host
opens it, where the thread scope of that chat reads the run from its start.
Stop withdraws the start: it stops creating the chat, or cancels its first
message's run. The `messageContext` of a `ThreadProvider` is captured when
the user sends and reaches the client tools of that message's run
(`onBeginRun`), also for a new chat's first message when the host context
changed while the chat was being created.

In an existing chat, a sent message leaves the composer at once and shows as
pending; one that fails comes back into it. While a file of the chat is
processing, a message waits for it and Stop takes it back; a host can keep
waiting messages beyond a reload with the runtime's `waitingMessages`
storage. Regenerating the last answer leaves the chat at once, asks the
server to answer the last prompt anew, and reads the stored chat again once
the run ended, so an answer the server kept comes back. Editing a sent prompt
saves only its new text and keeps the answers.

Client tools register an executor, a card, or both by tool name
(`createClientToolRegistry` from `@ayunis/chat/tool-cards`), and the
`ThreadProvider`'s `clientTools` dispatch invokes them. The shared lifecycle
coordinates execution, consent and deferred results and routes results to the
run. An invocation returns the result text, or the text with images
(`ClientToolOutput`), which go with the result to the model for that
continuation only. Web registers `check_artifact` this way; Outlook and Excel
register their mail and worksheet tools.

An action outside the chat, such as the Web artifact panel's "Have the
assistant fix it", sends a message through the open chat with
`runtime.runs.requestMessage(threadId, text)`. The chat handles it like a
typed message; it returns false when that chat is not open or cannot send
right now (an answer running, files uploading). `useMessageRequest(threadId)`
is the same for the UI, and says whether the chat can send.

`useHistory({ search, filters, filtered, pagination })` pages through the
session's chats, 20 at a time, through the session's client. The request names
no surface: the session decides whose and which surface's chats come back, so
an Outlook token lists only Outlook chats and the web app only its own.
`filters` are further parameters of the chat list, passed on as they are
(`ChatHistoryFilters`). By default they scope the history, e.g. to one
routine's chats, so a scope without chats is `empty`; with `filtered` they are
the user's choice, like a search, so a page without matches is `filtered`
rather than empty. Deleting the last chat of the last page goes back a page.
`chatHistoryQuery(client, { search, filters, page })` is the page's query,
e.g. for a route loader to prefetch.

## UI parts

`@ayunis/chat/ui` holds the parts a surface composes its screens from. They
read the surrounding thread scope rather than props, take a `className`, and
expose their state as `data-*` attributes. A part renders nothing when the
session lacks its capability or the message lacks what it acts on.

- `Thread.Root` frames the thread and provides what the parts below it
  share: the masked values and their reveal, the cited sources and their
  dialog, how far the user scrolled, and the tool cards (`toolCards`, the
  `clientTools` registry's cards, and the package's question card). Its
  `events` are the host's: `onOpenArtifact`, `onMessageCopied`,
  `onCodeCopied`, `onChartDownloaded` (a chart in an answer or on a tool
  card), and `onNavigate`/`hrefFor` for a cited recording
  (`ChatNavigationTarget`); without `onNavigate`, the recording has no link.
- `Thread.Viewport` scrolls the messages and follows the latest one until
  the user scrolls up; `Thread.Header` lies over its top
  (`data-scrolled`); `Thread.Footer` stays below it, with
  `Thread.ScrollToBottom` inside showing the jump to the latest message.
  `useContentScrollHeader` frames a host page the same way.
- `Thread.Messages` renders each message in its own scope, then the prompt
  on its way, the files it waits for and the start of the answer.
  `components` replaces how a `UserMessage`, `AssistantMessage` or
  `SystemMessage` (a routine's reminder) is composed; the defaults are the
  chat's own. `useMessage` tells a composition which message it renders,
  e.g. the user's first prompt, before which Web shows its context hint.
  `Thread.Empty` shows its children while the thread has no message.
- `Thread.AnonymousBadge` marks an anonymous chat.
- `Message.Root`, `.Content` (a prompt's text, an answer's timeline, a
  reminder's notice), `.Attachments` (a prompt's images) and `.Status` (the
  response-start orb, or the compaction status while the chat compacts).
- `MessageActions.Root` and `.Copy`, `.Edit` (a dialog that stays open until
  the new text was saved; not while an answer runs), `.Regenerate` (only the
  last answer, not while an answer runs or a file processes) and
  `.ReadAloud` (only with the session's read-aloud capability).
- `ThreadMenu.Root` is the ⋮ menu of the surrounding chat, with
  `ThreadMenu.Rename` (a dialog) and `ThreadMenu.Delete` (after a
  confirmation; deleting stops the chat's run, and `onThreadDeleted` lets
  the host leave it). A host adds its own items between them; they read the
  chat with `useThreadMenu`, whose `openDialog` opens the host's dialog once
  the menu has closed.
- `ToolCall` shows a call with its registered card, or its confirmation
  card; `Markdown`, `Citation` and `PiiText` render text as the chat does.
  With `renderVisuals`, which only an assistant's answer sets, `Markdown`
  also shows the [visuals](#visuals) an answer contains.
- `Notices.ProviderFault` and `Notices.UnavailableModel` warn about the
  thread's model (`useThreadModel` says which model it runs on and whether it
  was withdrawn), `Notices.AcademyGate` about a missing academy certificate.
  `Notices.Outlet` shows the session's notices.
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
  pane), `.Voice` (only with voice; `acquireMicrophone` is the host's
  device access) and `.Send` (Stop while sending). Files dropped on or pasted
  into the root attach to the message. `useComposerStatus` reads whether it
  sends (`idle`, `submitting`, `streaming`, the root's `data-state`). The
  model picker shows also with a single model; the session's `modelChoice`
  capability is there for a later product decision.
- `NewChat.Root` is a new chat: the thread scope without an ID, with
  `layout`, `draftKey`, `messageContext` and `onThreadCreated`, which in
  the `page` layout waits until the new chat has settled. It settles from
  the first send until the created chat replaces it; a stopped start or an
  ended session reports nothing. Inside it, `NewChat.Backdrop`, `.Stage`
  (the lift and the settle), `.Greeting`, `.Starters` with `.Starter prompt`,
  `.ComposerStack` (with the disclaimer while settling) and `.Dock` (with the
  privacy hint). `useNewChat` reads its layout, whether it settles, the
  composer's selection and a handle on the composer (`setMessage`,
  `sendMessage`, `addFiles`), e.g. for a link's prefill.
- `History.Root` pages through the session's chats (`search`, `filters`,
  `filtered`, `pagination`, `onSelect`, `hrefFor`, `onEmptyChange`,
  `onThreadDeleted`). Without `pagination`, it keeps its page and starts
  over when the search or filters change. Inside it, `History.Loading`,
  `.LoadError` (with retry), `.Empty` (with `onNewChat`), `.List` (`order`,
  and each chat's composition as `children`, `History.Item` by default) and
  `.Pagination` (`compact`, and `renderLink` for pages that are links).
  `History.Item` links to the chat and offers Delete, with a confirmation and
  toasts, unless `deletable` is `false`; its `children` add actions, which
  read their chat with `useHistoryItem`, and it takes the host's
  `untitledLabel` and `testId`. `useHistoryState` reads the page and its
  states, for a host's own empty or loading state.

The composer's own errors (an image too large, dictation failed) are toasts;
the engine's reach the user through the notice outlet.

Tool cards are registered by tool name (`@ayunis/chat/tool-cards`). A
registration can also supply an action label, mark a tool as creating an
artifact, or group successive operations on the same artifact by family. An
action with a `failedLabelKey` opts the tool into a failed state: a call
whose result is an error (or matches `isLegacyFailure`, for results stored
before errors were recorded) shows that label with an error icon, and its card
gets the `failure` with the stored error code. Other tools show failed calls
like finished ones. Cards receive the tool call, its result, streaming state
and an optional `onOpenArtifact` callback; the host decides how to open an
artifact. The package registers one card itself: `ask_user`, a question card
whose answer it posts as the call's result; while one waits, a message sent
from the composer is posted as its answer instead. Host cards hand their call
back the same way with `useToolCallResult`: the result they post resumes the
run that ended on the call.

Calls held for the user's confirmation get the package's confirmation card
instead: `request_environment` the remote-environment card (name and what the
environment offers, from `GET /accessible-environments`, without "Always
allow"), every other call the generic card.

## Visuals

An answer can contain cards, columns, lists, charts, schedules and flowcharts
as blocks of its Markdown.
[`@ayunis/visual-answers`](../visual-answers/SUMMARY.md) parses them into
elements; `src/shared/ui/visuals` has one component per element, typed
against `VisualElements`, so an element without a component doesn't compile.
What only decorates or controls carries `NOT_CONTENT`
(`src/shared/lib/copy-excluded.ts`): copying and reading aloud leave it out.

Users can tick checklist items. The ticks are React state of the card, column
or list around them (`task-scope.tsx`), so they reset on reload. A `button`
sends its label and the ticked and open items as the user's message, through
`MessageRequestContext`, which `Thread.Messages` fills with
`useMessageRequest`; it is disabled while the chat can't send. The message is
read from what is on screen: `data-message-text`
(`src/shared/lib/markdown/message-text.ts`) says what a node stands for in
it, so a masked name is sent as its token and a citation is left out. Inside
a button, `WithoutControlsContext` keeps names, links and citations from being
controls of their own.

A `chart` draws the table inside it. `src/shared/ui/charts` holds the drawing
and the PNG download, which Web's cards of the `bar_chart`, `line_chart` and
`pie_chart` tools use too, through `@ayunis/chat/charts`; `fluid` is what
answers add to it (narrow cards, a light image in dark mode), so stored
charts stay as they were. The chart library is large, so an answer loads it
with its first chart (`VisualChart.tsx`); only `./charts` imports it
statically. The table itself stays in the page, visually hidden, for copying,
reading aloud and screen readers. Its names aren't controls there, and what
its cells cite is listed below the drawing. `VisualBoundary` shows the
content as text when a drawing can't load or fails.

A `schedule` is one real table, whose merged cells are the bars. Each bar also
names its periods in visually hidden text.

A flowchart is Mermaid code, and Mermaid only parses and arranges it
(`src/shared/ui/visuals/flowchart`, loaded with an answer's first flowchart).
`readFlowchart` keeps what the code says: steps, connections, groups and
tones. Mermaid then arranges a source written from that, whose labels are
letters as wide as the texts (`layout-source.ts`), and `FlowchartDrawing`
draws the positions in the chat's own components. So links, scripts, images
and styles in the code, or Mermaid syntax in a name, never reach the page, and
colours follow the theme. Settings go into that source: `mermaid.initialize`
is global and would change the diagrams of Web's artifact viewer. The steps in
words are the text version. Code Mermaid can't read, and other Mermaid
diagrams, stay code blocks.

The design system's Storybook (`./storybook up`) shows every visual under
"Chat/Visual answers", light and dark, at chat width and at 360 px, and at
any point of a stream (`src/test-host/visual-answers.stories.tsx`).

## Structure

`src` follows the frontend's Feature-Sliced Design, with the layers that apply
to a library (no `app/`, routes, layouts or screens):

| Layer      | Slices                                                                                                                                           |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `parts`    | `thread` (`Thread`, `Message`, `MessageActions`), `thread-menu`, `composer`, `new-chat`, `history`, `notices`, `text` (`PiiText`)                |
| `widgets`  | `composer`, `timeline`, `message-list`, `history-list`                                                                                           |
| `features` | `attachments`, `voice`, `read-aloud`, `citations`, `pii-reveal`, `thread-actions` (rename/delete), `model-presentation`, `ask-user`              |
| `shared`   | `model` (registries, navigation targets), `lib` (Markdown plugins, UI helpers), `ui` (Markdown, visuals, links, dialogs, the scroll frame's CSS) |

Below the layers, `src/engine` holds the [engine](#engine): `client`
(`ChatClient` and the session data hooks), `runtime`, `runs` (run lifecycle,
stream, reconciliation), `tools` (client-tool dispatch), `thread` (the thread
scope and the conversation's run), `start` (new chats), `composer`,
`drafts`, `history`, `notices` and `capabilities`. Every layer may import it
through its `index.ts`. Inside a slice, files sit in the frontend's segments:
`ui/`, `model/`, `api/` and `lib/`. Only the package entry points (`src/*.ts`,
listed below) sit at the root of `src`; `src/user-client` holds the user
adapter, and `src/test-host` the neutral test host and the test setup.

Files import each other through the package's private `#/` alias (the
`imports` field of `package.json`, like the frontend's `@/`), with the file
extension, or through `./` within a folder. `.dependency-cruiser.cjs` enforces
in `deps:check` (pre-commit and CI):

- a layer imports only from layers below it (`parts` → `widgets` →
  `features` → `shared`), and the engine imports none of them, no stylesheet
  and nothing from `@ayunis/ui`;
- the layers reach the engine only through `src/engine/index.ts`;
- another slice is reached only through its `index.ts`;
- the entry points reach slices through their `index.ts`, and no layer
  imports an entry point;
- no host imports (`ayunis-core-frontend`, `apps/*`, `@ayunis/office-addin`)
  and no module named after a surface;
- `@ayunis/api-client` only through `/schemas` outside the user adapter, and
  nothing imports the user adapter but its entry point;
- no circular dependencies.

## Test host

`src/test-host` composes the chat's screens from the parts in a session's
`ChatRuntimeProvider` (`compositions.tsx`: a conversation with its menu, a new
chat, a history and a composer placed in a page), with the user client
against a stand-in backend on the configured API transport. It knows no
surface. `neutral-host.test.tsx` covers sending and streaming, a new chat's
first message (stopped while created or settling, created after the host left
it, and its send-time context), Stop, rejoining a run in progress, switching
chats mid-stream, completing a registered client tool, renaming and deleting,
and the history's pages; `conversation.composition.test.tsx` covers the
conversation in more depth. They run with the package's `test` script in CI.

## Public API

`exports` lists only what hosts use. Everything else under `src` is internal.

| Entry point                                           | Exports                                                                                                                                                                                                                                                                                                                                                | Why a host needs it                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@ayunis/chat/engine`                                 | `createChatRuntime`, `ChatRuntimeProvider`, `ThreadProvider`, `useThread`, `useComposer`, `useCapabilities`, `useHistory`, `chatHistoryQuery`, the `ChatClient`, start-option, thread-state and client-tool types                                                                                                                                      | Every surface mounts the session's runtime and scopes its screens to threads; Web also drives its runtime from the sidebar and on sign-out, and prefetches the history in its route loaders                                                                                                                                                                                                                       |
| `@ayunis/chat/ui`                                     | `Thread`, `Message`, `MessageActions`, `UserMessage`, `AssistantMessage`, `SystemMessage`, `useMessage`, `ThreadMenu`, `useThreadMenu`, `Composer`, `useComposerStatus`, `NewChat`, `useNewChat`, `History`, `useHistoryItem`, `useHistoryState`, `ToolCall`, `Markdown`, `Citation`, `PiiText`, `Notices`, `useThreadModel`, `useContentScrollHeader` | A surface composes its own screens from the parts and mounts `Notices.Outlet` at its root                                                                                                                                                                                                                                                                                                                         |
| `@ayunis/chat/user-client`                            | `createUserChatClient`                                                                                                                                                                                                                                                                                                                                 | Web, Outlook and Excel connect the chat to the signed-in user's API                                                                                                                                                                                                                                                                                                                                               |
| `@ayunis/chat/ui.css`, `markdown.css`, `composer.css` | The parts' styles                                                                                                                                                                                                                                                                                                                                      | Hosts load the package styles through their Tailwind stylesheet                                                                                                                                                                                                                                                                                                                                                   |
| `@ayunis/chat/runs`                                   | The run endpoint and observer types, `ClientToolDispatch`, `latestToolMessages`, `listClientToolCalls`                                                                                                                                                                                                                                                 | A host types its `observeRun` and its client tools; Outlook reads tool calls for its mail tools                                                                                                                                                                                                                                                                                                                   |
| `@ayunis/chat/tool-cards`                             | `createToolCardRegistry`, `ToolCallFailure`, `ToolCardProps`, `ToolCardRegistration`, `useToolCallResult`, `createClientToolRegistry`, `ClientToolRegistration`                                                                                                                                                                                        | Hosts register their rich tool cards and client tools                                                                                                                                                                                                                                                                                                                                                             |
| `@ayunis/chat/charts`                                 | `BarChartCard`, `LineChartCard`, `PieChartCard`                                                                                                                                                                                                                                                                                                        | Web's cards of the chart tools draw stored calls as answers draw their charts                                                                                                                                                                                                                                                                                                                                     |
| `@ayunis/chat/markdown`                               | `Markdown`, `CodeBlock`, `PiiText`, the PII mask, speaker and source citation providers, `SpeakerName`, `resolvePiiTokens`, `resolveSpeakerTokens`, `SPEECH_TEXT_ATTRIBUTE`, `SUGGESTED_SPEAKER_MARKER_ATTRIBUTE`                                                                                                                                      | Web's Markdown widget renders chat tool cards, notifications, release notes, recordings and diagrams, and its exports resolve PII tokens; Web's recording page names speakers in the summary (`{{speaker:N}}`) and transcript, marks AI-suggested names with a sparkle its summary copy leaves out, and offers renaming through the speaker provider's edit request; Outlook's draft widget shows PII-masked text |
| `@ayunis/chat/composer`                               | `ProcessingGlow`, `ChatDraftStorage`, `createMemoryChatDraftStorage`                                                                                                                                                                                                                                                                                   | Web's form fields show the composer's processing glow                                                                                                                                                                                                                                                                                                                                                             |
| `@ayunis/chat/i18n`                                   | Compact German and English resources for the parts in narrow Office hosts                                                                                                                                                                                                                                                                              | Outlook, Excel, and later Office hosts share the same copy and compose only their app-specific overlays; Web keeps its richer product-page resources                                                                                                                                                                                                                                                              |
| `@ayunis/chat/history`                                | `RenameThreadDialog`                                                                                                                                                                                                                                                                                                                                   | Web's sidebar renames a chat with the chat's dialog                                                                                                                                                                                                                                                                                                                                                               |
| `@ayunis/chat/model-presentation`                     | Model modes, provider flags, model and mode info cards, tier stars, the fault indicator, the academy notice and the wordmark                                                                                                                                                                                                                           | Web's model settings, model catalogue, routine and default-model fields and the onboarding welcome present models as the chat does                                                                                                                                                                                                                                                                                |
| `@ayunis/chat/new-chat`                               | `NewChatBackdrop`                                                                                                                                                                                                                                                                                                                                      | Web shows the new chat's backdrop on the page that replaces it without a model and behind its onboarding welcome                                                                                                                                                                                                                                                                                                  |
| `@ayunis/chat/upload-policy`                          | The accepted file types, size limits and `oversizedDocumentLimit`                                                                                                                                                                                                                                                                                      | Web's file handlers and recording uploads apply the chat's upload policy                                                                                                                                                                                                                                                                                                                                          |
| `@ayunis/chat/source-errors`                          | `getSourceProcessingErrorReason`                                                                                                                                                                                                                                                                                                                       | Web's knowledge-base documents and recordings explain a processing failure as the chat does                                                                                                                                                                                                                                                                                                                       |
