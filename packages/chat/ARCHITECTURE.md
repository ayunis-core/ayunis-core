# Chat surface architecture

`@ayunis/chat` owns one Ayunis chat product. The established Web experience is
the canonical design and interaction contract. Web, Outlook, and future Office
applications configure that product; they do not copy or restyle it.

An Outlook task pane is a narrow host, not the Web phone experience. Width can
change layout where the canonical component explicitly supports it, but it does
not authorize an Office-specific hierarchy or visual language. Any intentional
visual or interaction deviation needs product approval before implementation.

## Target dependency direction

```mermaid
flowchart TB
  DESIGN["Existing Web customer experience<br/>design authority"]

  subgraph HOSTS["Thin surface hosts"]
    WEB["Web<br/>router · cache · analytics · workspaces · artifacts"]
    OUTLOOK["Outlook<br/>Office auth · mail context · Reply / Reply All"]
    OFFICE["Future Office hosts<br/>Word · PowerPoint · Excel"]
  end

  subgraph CHAT["@ayunis/chat · shared product"]
    EXPERIENCE["Canonical experience<br/>new chat · composer · conversation · history"]
    RUNTIME["Client runtime<br/>runs · streaming · cancellation · reattach · client tools"]
    CONTRACTS["Surface-neutral contracts<br/>ChatConfig · adapters · registries"]
    EXPERIENCE --> RUNTIME
    EXPERIENCE --> CONTRACTS
    RUNTIME --> CONTRACTS
  end

  BACKEND["Backend services<br/>runs + SSE · threads · models · sources · tool results"]

  DESIGN -. "defines package defaults" .-> EXPERIENCE
  WEB -->|"configures + renders"| CHAT
  OUTLOOK -->|"configures + renders"| CHAT
  OFFICE -->|"configures + renders"| CHAT
  CONTRACTS -->|"injected adapters"| BACKEND
```

The dependency direction is one-way: hosts import `@ayunis/chat`; the package
never imports a host. `ayunis-core-frontend/.dependency-cruiser.cjs` enforces
that boundary for the Web application and every `apps/*` host. Hosts import
only the entry points in `package.json` `exports`; the
[README](./README.md#public-api) justifies each one. The package ESLint
configuration rejects surface-named behavior and styling branches.

Inside the package, `src` follows the frontend's Feature-Sliced Design:
`screens` → `parts` → `widgets` → `features` → `shared`, each slice with `ui/`,
`model/`, `api/` and `lib/` segments and an `index.ts` as its API for other
slices. `packages/chat/.dependency-cruiser.cjs` enforces the layer order, the
slices' `index.ts` boundary, the engine's entry point (`src/engine/index.ts`)
as the layers' only way into the engine, and the absence of cycles in the package's
`deps:check`, which pre-commit and CI run. The
[README](./README.md#structure) maps the slices.

## Ownership contract

| Concern                 | Package owns                                                                                                                                                                                                                 | Host supplies                                                                                                                                                                                                        |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product presentation    | Message hierarchy, timeline, the whole composer, the new chat, the conversation header, model presentation, history rows, shared notices                                                                                     | The frame around the screens, e.g. the page header                                                                                                                                                                   |
| Run lifecycle           | Send, stream, cancel, reattach, event routing, reconciliation                                                                                                                                                                | The `ChatClient`'s runs, cache refresh, analytics, authentication recovery                                                                                                                                           |
| Principal/session state | The session runtime (`ChatRuntimeProvider`): every run, new chats being created, drafts through `ChatDraftStorage`, session reset                                                                                            | One runtime per principal at the app or pane root, a stable `sessionKey` and principal-scoped storage                                                                                                                |
| Shared data             | Models, modes, chat-start defaults, embedding and academy status, the voice flag, uploads and transcription through the `ChatClient`                                                                                         | The `ChatClient` (`createUserChatClient` on the configured API transport) and its query client                                                                                                                       |
| Models                  | Canonical selector, model/mode presentation, the new-chat selection and default, the locked selector of an existing chat                                                                                                     | A preferred initial model for a new chat, e.g. from a link (`NewChat` `prefill`)                                                                                                                                     |
| Attachments             | Selection state, pending previews, upload policies, direct thread uploads with progress, source chips, upload and removal errors                                                                                             | Nothing                                                                                                                                                                                                              |
| New chat                | Greeting and starter layout, backdrop, composer lift and settle, academy notice, privacy hint, disclaimer, the start (create, upload, attach, send the first message)                                                        | `NewChat` `content` (greeting, starter prompts), `draftKey`, `prefill`, and `events.onThreadCreated`, which opens the chat                                                                                           |
| History                 | Loading and paging the session's chats, rows, loading/error/empty states, deletion with its confirmation, pin and Move to workspace, favorites first                                                                         | `onSelect`, `search`, `workspaceIds`, an optional URL-held `pagination`, the frame (switched on `onEmptyChange`)                                                                                                     |
| Voice                   | Recording, transcription, and the instance's `voiceEnabled` flag                                                                                                                                                             | Nothing                                                                                                                                                                                                              |
| Surface-specific data   | Knowledge-base and integration menus and chips, the selected-skill badge, workspace picker, pinned skills, unread tabs, onboarding hint, Move to workspace, pin, artifact button, context hint, breadcrumbs, header New chat | `ChatConfig.knowledgeBases`, `integrations`, `skills`, `workspaces`, `productUpdates`, `onboarding`, `favorites`, `artifactPanel`, `contextHint`, `trail`, `newChat`; absent data shows nothing and requests nothing |
| Client tools            | Registry, dispatch, consent, deferred results, result routing                                                                                                                                                                | Office.js or other host executor and its context (`ChatConfig.clientTools`)                                                                                                                                          |
| Rich tools/artifacts    | Registry-driven timeline cards                                                                                                                                                                                               | `ChatConfig.toolCards` and `onOpenArtifact` host action                                                                                                                                                              |
| Conversation            | Thread loading, header, citations and their dialog, PII reveal, read aloud, message images, nudges, response-start orb, compaction status, file-processing rows, sent/waiting/failed message                                 | `threadId`, navigation (`onNavigate`, `hrefFor`) and the frame around the screen                                                                                                                                     |

Core presentation has no generic render override or theme prop. The chat's
public screens are `NewChat`, `Conversation`, `History` and the embedded
`NewChatComposer`. They have no slots: their controls, header, notices and
hierarchy are package-owned, and the host configures them only through data in
`ChatConfig`, the new chat's strict `content` and typed props. No `ReactNode`,
component or render function enters `ChatConfig` or the screens' props, except
the tool-card and client-tool registries, which register a tool's card by name;
`screen-props-carry-no-ui.test.ts` enforces it at type level. Markdown follows
the document theme through `@ayunis/ui`.

The screens are composed from the [UI parts](./README.md#ui-parts) of
`@ayunis/chat/ui` (`Thread`, `Message`, `MessageActions`, `Composer`,
`NewChat`, `History`, `ToolCall`, `Notices`), which read the thread scope
instead of props; surfaces compose their own screens from the same parts.
The engine shows nothing itself: it raises notices that the host's
`Notices.Outlet` shows.

## Public host boundaries

Every host mounts the session runtime, `ChatRuntimeProvider` from
`@ayunis/chat/engine`, once at its app or pane root; the screens are thread
scopes of it (`ThreadProvider`, `null` for a new chat), so a run is never
handed from one screen to another. The Office apps render one chat pane,
`OfficeChatPane` from `@ayunis/office-addin/chat-pane`, which composes its
new chat, conversation and history from the UI parts and owns its query
client and screen selection; an app adds its tools, tool cards, starters,
greeting and current item. Web continues to compose the screens through its
router and query client.

| Boundary             | Contract                                                     | Valid host responsibility                                                        |
| -------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Session              | `ChatRuntimeProvider` (`client` or `runtime`)                | Mount one per principal; reset it when the principal changes                     |
| Notices              | `Notices.Outlet` (`@ayunis/chat/ui`)                         | Mount it once inside the runtime provider; it shows what the session raises      |
| Configuration        | `ChatConfig`                                                 | Session key, layout, surface-specific data, events, tour targets                 |
| Backend access       | `ChatClient`                                                 | Pass the user client (`createUserChatClient`) or another adapter                 |
| Feature availability | Optional `ChatConfig` data                                   | Pass the data a surface supports; never use a surface name as the condition      |
| New-chat content     | `NewChat` `content` and `prefill`                            | Greeting, starter prompts, and a link's model, message or files                  |
| Conversation data    | `Conversation` `threadId`                                    | Choose the chat; the package loads it through the host's chat client             |
| History              | `History` `onSelect`, `search`, `workspaceIds`, `pagination` | Open the chosen chat; keep the search, filter and page where the host wants them |
| Embedded start       | `NewChatComposer` `workspaceId`, `origin`                    | Embed a new chat's composer in a host page, under the same rules                 |
| Runtime effects      | `ChatConfig.events`                                          | Refresh host caches, analytics, navigation, auth recovery                        |
| New-chat start       | `events.onThreadCreated`                                     | Open the created chat; never start or stream the first message in the host       |
| Message context      | `ChatConfig.messageContext`                                  | Capture the host's context at send, e.g. the open email, for the run's tools     |
| Client tools         | `ClientToolDispatch` and the client-tool registry            | Execute host APIs; the package coordinates lifecycle and results                 |
| Host-sent messages   | `runtime.runs.requestMessage`                                | Send a prefilled message through the open chat for an action outside it          |
| Rich cards           | Tool-card registry (`ChatConfig.toolCards`)                  | Register domain cards and artifact opening behavior                              |
| Drafts               | `ChatDraftStorage`                                           | Persist drafts under a principal-, client-, and context-safe key                 |

Web router/AppLayout, TanStack Query ownership, analytics, workspaces,
onboarding, and artifact panels stay in the Web host. Office authentication,
Office.js, current mail/document context, Reply/Reply All, and client-tool
executors stay in the Office host. The history request names no surface: the
backend lists the authenticated session client's chats, and request parameters
cannot select another surface, so Web, Outlook, and Excel histories do not mix.
Office manifests and task-pane URLs are outside the package contract.

## Parity baseline

Visual evidence is captured at the affected viewport during each migration PR;
it is not stored as brittle screenshot assertions. Durable tests protect the
user-visible behavior behind each state.

| State               | Canonical Web baseline                                                 | Office pane baseline                                                                | Durable checks                                                                                                                                                                                   |
| ------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| New chat            | Web greeting, workspace context, backdrop, composer lift, privacy hint | Same product shell at pane width with the app's greeting and starter prompts        | `new-chat-first-message.spec.ts`, `new-chat.test.tsx`, `new-thread.test.tsx`, `onboarding-hint.spec.ts`, `pane-new-chat.spec.ts`, `embedded-pane.spec.ts`, `excel/task-pane.spec.ts`             |
| Active conversation | Shared messages/timeline, streaming, Stop, citations, PII reveal       | Same conversation/runtime with Office tools and pane navigation                     | `send-message.spec.ts`, `background-run.spec.ts`, `pane-chat.spec.ts`, `pane-review-regressions.spec.ts`, `excel/task-pane.spec.ts`                                                              |
| Composer            | Web spacing, prompt history, send/stop, voice, anonymous mode          | Same hierarchy and interactions within the narrow pane                              | `new-chat-composer.test.tsx`, `draft-persistence.spec.ts`, `pane-review-regressions.spec.ts`                                                                                                     |
| Model picker        | Desktop modes plus `More models`; phone lists models inline            | `layout: 'narrow'` keeps the desktop hierarchy; existing-chat selector stays locked | `ModelSelectorMenu.test.tsx`, `model-modes.spec.ts`, `embedded-pane.spec.ts`                                                                                                                     |
| Attachments         | Pending/processing/error/ready states and send gating                  | Same states through the bearer transport                                            | `new-chat-slow-file.spec.ts`, `pdf-upload.spec.ts`, `pane-upload.spec.ts`, `pane-new-chat.spec.ts`                                                                                               |
| History             | Web-scoped rows, pin, Move to workspace, delete, pagination in the URL | Surface-scoped rows; Back to start preserves draft while New chat clears it         | `test-host/neutral-host.test.tsx`, `history-scope.spec.ts`, `content-search.spec.ts`, `pane-chat.spec.ts`, `embedded-pane.spec.ts`, `pane-review-regressions.spec.ts`, `excel/task-pane.spec.ts` |
| Notices/errors      | Provider fault, unavailable model and retry states                     | Shared notices plus pane sign-in/retry recovery                                     | `model-provider-fault.spec.ts`, `embedded-pane.spec.ts`                                                                                                                                          |

## Migration rule

Extract from Web first, verify Web is unchanged, then adopt the package entry in
Outlook and future surfaces. A migration is incomplete while a host retains a
parallel run lifecycle or a second implementation of package-owned product UI.

Web renders the package screens, each with a `ChatConfig`; the Office apps
render the Office chat pane, composed from the parts.
The neutral test host (`src/test-host`) builds the chat from `ChatConfig`
alone and proves send, stream, stop, rejoin, switching chats mid-stream, a
client tool, rename, delete and the history's pages;
`conversation.composition.test.tsx` covers the conversation in more depth.
Visitor endpoint adaptation remains in AYC-2049 and does not change this
ownership contract.
