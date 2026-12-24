# Chat package architecture

`@ayunis/chat` is the one Ayunis chat, built once for every surface: Web, the
Office add-ins (Outlook, Excel, later Word) and later the website chatbot. It
shares the chat's **behaviour** and its **building blocks**, not screens. The
established Web experience stays the design and interaction contract: a part
looks and behaves the same wherever a surface places it.

The package has two layers, each its own entry point:

- **The engine** (`@ayunis/chat/engine`) is the chat without UI: the session
  runtime with every run (send, stream, stop, rejoin, client tools and their
  deferred results, tool-call approvals), new chats being created, drafts,
  history pages and what the session may use. It reaches the backend only
  through the injected `ChatClient`.
- **The parts** (`@ayunis/chat/ui`) are small composable components that read
  the engine's state from context: `Thread.*`, `Message.*`,
  `MessageActions.*`, `Composer.*`, `NewChat.*`, `History.*`, `ThreadMenu.*`,
  `ToolCall`, `Markdown`, `Citation`, `PiiText` and `Notices.*`.

**The package ships no screens.** Each surface composes its own from the
parts: Web in `ayunis-core-frontend`, the Office pane in
`packages/office-addin`, the website chatbot later in its own app. A layout
moves into the package only once two surfaces need the same one.

## Dependency direction

```mermaid
flowchart TB
  DESIGN["Existing Web customer experience<br/>design authority"]

  subgraph SURFACES["Surfaces compose their own screens"]
    WEB["Web · ayunis-core-frontend<br/>router · workspaces · favorites · onboarding · artifacts"]
    PANE["Office pane · @ayunis/office-addin<br/>pane header · navigation · history"]
    APPS["Outlook · Excel<br/>tools · tool cards · starters · current item"]
    APPS --> PANE
  end

  subgraph CHAT["@ayunis/chat"]
    UI["@ayunis/chat/ui<br/>Thread · Message · Composer · NewChat · History · ThreadMenu · Notices"]
    ENGINE["@ayunis/chat/engine<br/>runtime · thread scope · runs · composer · history · capabilities"]
    CLIENT["ChatClient<br/>@ayunis/chat/user-client"]
    UI --> ENGINE
    ENGINE --> CLIENT
  end

  BACKEND["Backend<br/>runs + SSE · threads · models · sources · tool results"]

  DESIGN -. "defines how the parts look" .-> UI
  WEB -->|"composes"| CHAT
  PANE -->|"composes"| CHAT
  CLIENT --> BACKEND
```

The direction is one-way: surfaces import `@ayunis/chat`; the package never
imports a surface. Hosts import only the entry points in `package.json`
`exports`; the [README](./README.md#public-api) justifies each one.

`packages/chat/.dependency-cruiser.cjs` enforces the boundaries in the
package's `deps:check`, which pre-commit and CI run:

- **The engine imports no UI** (`engine-no-ui`, `engine-no-design-system`):
  `src/engine` imports no layer, no stylesheet and nothing from `@ayunis/ui`.
  The UI reaches the engine only through `src/engine/index.ts`.
- **Neither layer imports a host** (`no-hosts`): nothing in the package
  imports `ayunis-core-frontend`, `apps/*` or `@ayunis/office-addin`.
- **Package code names no surface** (`no-surface-names`,
  `no-surface-named-modules`): no module of the package, and nothing it
  imports, is named after a surface (Web, Outlook, Excel, Word, PowerPoint,
  Office, visitor, embedded). The package ESLint configuration rejects the
  same names as identifiers and string literals.
- **Backend only through the `ChatClient`**
  (`backend-only-through-chat-client`): only the user adapter imports
  `@ayunis/api-client` endpoints, the transport or the uploader; everyone may
  import its `/schemas`.

Inside the package, `src` follows the frontend's Feature-Sliced Design:
`parts` → `widgets` → `features` → `shared`, below them the engine, each slice
with `ui/`, `model/`, `api/` and `lib/` segments and an `index.ts` as its API
for other slices. `deps:check` enforces the layer order, the slices'
`index.ts` boundary and the absence of cycles too. The
[README](./README.md#structure) maps the slices.

## Ownership contract

| Concern                 | Package owns                                                                                                                                                                                 | Surface supplies                                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Screens                 | Nothing: the parts and the state they read                                                                                                                                                   | Its own new chat, conversation, history and embedded composers, composed from the parts, with the frame around them                |
| Run lifecycle           | Send, stream, cancel, reattach, event routing, reconciliation, a new chat's start                                                                                                            | The `ChatClient`'s runs, cache refresh, analytics, authentication recovery (`ThreadProvider` `events`)                             |
| Principal/session state | The session runtime (`ChatRuntimeProvider`): every run, new chats being created, drafts through `ChatDraftStorage`, session reset                                                            | One runtime per principal at the app or pane root, keyed by the principal, and principal-scoped storage                            |
| Backend access          | Every call through the `ChatClient` and the React Query keys it names                                                                                                                        | The client (`createUserChatClient` on the configured transport, or another adapter) and its query client                           |
| Capabilities            | Deriving what the session may use from what the backend returns; parts hide themselves without it                                                                                            | Nothing: no on/off flags                                                                                                           |
| Conversation            | Thread loading, messages and timeline, citations and their dialog, PII reveal, read aloud, message images, nudges, response-start orb, compaction status, file-processing rows, scroll state | `Thread.*` placed in its layout, `ThreadProvider threadId={id}`, the header around `ThreadMenu.*` and `Thread.AnonymousBadge`      |
| Composer                | The message, prompt recall, paste and drop, attachments with their upload policy, model and mode choice, anonymous mode, voice, send and stop                                                | `Composer.*` placed in its layout, plus its own plus-menu items and chips, e.g. Web's knowledge-base and integration menus         |
| New chat                | The thread scope without an ID, the lift and settle, greeting and starter layout, backdrop, disclaimer, privacy hint, reporting the created chat once it settled                             | `NewChat.Root` with its layout, greeting and starters, and what it opens on `onThreadCreated`                                      |
| History                 | Paging the session's chats, their loading, error and empty states, deletion with its confirmation, rows                                                                                      | `History.Root` with its search, `filters` and page, its row actions (e.g. Web's pin and Move to workspace) and its own empty state |
| Notices                 | Raising what failed where no view may be open (`runtime.notices`) and the composer's and model's notices                                                                                     | `Notices.Outlet` once inside its runtime provider; `Notices.*` where its layout shows them                                         |
| Client tools            | Registry, dispatch, consent, deferred results, result routing                                                                                                                                | The executor and its context (`ThreadProvider` `clientTools`, `messageContext`)                                                    |
| Rich tools/artifacts    | Registry-driven timeline cards                                                                                                                                                               | Its tool-card registry and `onOpenArtifact`                                                                                        |
| Surface-only features   | Nothing                                                                                                                                                                                      | Workspaces, favorites, onboarding, breadcrumbs, tour targets, product updates, artifact panel, context hint, in its own code       |

A feature only one surface has lives in that surface. It plugs in by placing
its own component among the parts (a header, a menu item, a chip), through the
tool-card and client-tool registries, through the start options of a new chat
(`ChatStartOptions`: the thread's create options, knowledge bases,
integrations) or through the context attached to each message. If adding a
feature to one surface means changing a type of the package, the boundary is
wrong.

The parts have no render overrides or theme props: their children and
`Thread.Messages`' `components` are how a surface arranges them. Each takes a
`className` and exposes its state as `data-*` attributes; brand colours come
from the `@ayunis/ui` CSS variables, and Markdown follows the document theme.

## Surfaces

Every surface mounts the session runtime, `ChatRuntimeProvider` from
`@ayunis/chat/engine`, once at its app or pane root, and `Notices.Outlet`
inside it. Its screens are thread scopes of that runtime: `ThreadProvider
threadId={id}` for a chat, `NewChat.Root` (or a bare `ThreadProvider
threadId={null}`) for a new one, so a run is never handed from one screen to
another.

- **Web** composes its screens in `ayunis-core-frontend`: the conversation in
  `pages/chat`, the new chat in `pages/new-chat`, the chat lists in
  `pages/chats`, the workspace and routine pages and the sidebar, and its
  composer in `widgets/chat-input`. Workspaces, favorites, onboarding,
  breadcrumbs, tour targets, unread notifications and product updates, the
  artifact panel and the context hint are Web's own code around the parts.
- **Office** renders one pane, `OfficeChatPane` from
  `@ayunis/office-addin/chat-pane`, which composes its new chat, conversation
  (with its own header) and history from the parts and switches the
  `ThreadProvider`'s `threadId`. Outlook and Excel add only their tools, tool
  cards, starters, greeting and current item.

| Boundary           | Contract                                                                      | Valid surface responsibility                                                  |
| ------------------ | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Session            | `ChatRuntimeProvider` (`client` or `runtime`)                                 | Mount one per principal; reset it when the principal changes                  |
| Notices            | `Notices.Outlet`                                                              | Mount it once inside the runtime provider; it shows what the session raises   |
| Backend access     | `ChatClient`                                                                  | Pass the user client (`createUserChatClient`) or another adapter              |
| A chat             | `ThreadProvider threadId={id}` with `events`, `clientTools`, `messageContext` | Choose the chat; refresh host caches, analytics and auth recovery in `events` |
| A new chat         | `NewChat.Root` or `ThreadProvider threadId={null}`, `onThreadCreated`         | Open the created chat; never start or stream the first message itself         |
| Start options      | `Composer.Root` `startOptions`                                                | File the chat under the surface's context, e.g. a workspace or an origin      |
| History            | `History.Root` `search`, `filters`, `filtered`, `pagination`                  | Open the chosen chat; keep the search, filter and page where it wants them    |
| Host-sent messages | `runtime.runs.requestMessage`                                                 | Send a prefilled message through the open chat for an action outside it       |
| Rich cards         | Tool-card registry (`Thread.Root` `toolCards`)                                | Register domain cards and the artifact opening behaviour                      |
| Client tools       | `ClientToolDispatch` and the client-tool registry                             | Execute host APIs; the package coordinates lifecycle and results              |
| Drafts             | `ChatDraftStorage`                                                            | Persist drafts under a principal-, client- and context-safe key               |

The history request names no surface: the backend lists the authenticated
session client's chats, and request parameters cannot select another surface,
so Web, Outlook and Excel histories do not mix. Office manifests and task-pane
URLs are outside the package contract.

## Parity baseline

Visual evidence is captured at the affected viewport during each migration PR;
it is not stored as brittle screenshot assertions. Durable tests protect the
user-visible behavior behind each state.

| State               | Canonical Web baseline                                                 | Office pane baseline                                                                   | Durable checks                                                                                                                                                                                   |
| ------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| New chat            | Web greeting, workspace context, backdrop, composer lift, privacy hint | Same product shell at pane width with the app's greeting and starter prompts           | `new-chat-first-message.spec.ts`, `new-chat.test.tsx`, `new-thread.test.tsx`, `onboarding-hint.spec.ts`, `pane-new-chat.spec.ts`, `embedded-pane.spec.ts`, `excel/task-pane.spec.ts`             |
| Active conversation | Shared messages/timeline, streaming, Stop, citations, PII reveal       | Same conversation/runtime with Office tools and pane navigation                        | `send-message.spec.ts`, `background-run.spec.ts`, `pane-chat.spec.ts`, `pane-review-regressions.spec.ts`, `excel/task-pane.spec.ts`                                                              |
| Composer            | Web spacing, prompt history, send/stop, voice, anonymous mode          | Same hierarchy and interactions within the narrow pane                                 | `new-chat-composer.test.tsx`, `draft-persistence.spec.ts`, `pane-review-regressions.spec.ts`                                                                                                     |
| Model picker        | Desktop modes plus `More models`; phone lists models inline            | `modelList="submenu"` keeps the desktop hierarchy; existing-chat selector stays locked | `ModelSelectorMenu.test.tsx`, `model-modes.spec.ts`, `embedded-pane.spec.ts`                                                                                                                     |
| Attachments         | Pending/processing/error/ready states and send gating                  | Same states through the bearer transport                                               | `new-chat-slow-file.spec.ts`, `pdf-upload.spec.ts`, `pane-upload.spec.ts`, `pane-new-chat.spec.ts`                                                                                               |
| History             | Web-scoped rows, pin, Move to workspace, delete, pagination in the URL | Surface-scoped rows; Back to start preserves draft while New chat clears it            | `test-host/neutral-host.test.tsx`, `history-scope.spec.ts`, `content-search.spec.ts`, `pane-chat.spec.ts`, `embedded-pane.spec.ts`, `pane-review-regressions.spec.ts`, `excel/task-pane.spec.ts` |
| Notices/errors      | Provider fault, unavailable model and retry states                     | Shared notices plus pane sign-in/retry recovery                                        | `model-provider-fault.spec.ts`, `embedded-pane.spec.ts`                                                                                                                                          |

## Tests

The neutral test host (`src/test-host`) knows no surface: it composes its
screens from the parts itself (`compositions.tsx`) on the user client against
a stand-in backend, and proves send, stream, stop, rejoin, switching chats
mid-stream, a client tool, rename, delete and the history's pages
(`neutral-host.test.tsx`); `conversation.composition.test.tsx` covers the
conversation in more depth. The parts' own tests compose the same screens.
Visitor endpoint adaptation remains in AYC-2049 and does not change this
ownership contract.
