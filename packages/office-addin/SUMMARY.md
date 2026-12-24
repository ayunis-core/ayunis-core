# Shared Office add-in foundation

`@ayunis/office-addin` contains what the Outlook, Excel, Word, and PowerPoint
task panes share: the platform plumbing and the Office chat screen.

- Office.js readiness, context access, display language, and dialog capability
- Office dialog sign-in and same-origin session handoff
- Cookie-free bearer sessions with serialized refresh and surface-specific
  refresh-token storage; the session generation changes when a logical session
  is replaced so hosts can reset principal-scoped chat state
- A host-neutral runtime that creates the session and sign-in dialog, configures
  the shared API transport once, and synchronizes the Office display language
- `mountOfficeAddin` mounts that runtime with the shared i18n provider.
  The auth shell keys the signed-in subtree by organization, user, and session
  generation and provides that same key to the host.
- The canonical Ayunis brand, authentication state machine, and signed-out shell
- Shared time windows and variant selection for host-owned greetings
- Microphone-only Office consent in supported web hosts and new Outlook on
  Windows, with a reload action after the first grant. Outlook uses the callback
  API, and Excel on the web uses the promise API. Other desktop hosts use their
  webview’s capture API. The caller supplies localized copy and handles recording.
- The Office chat screen (`./chat-pane`), described below.

## Office chat screen

`OfficeChatPane` is the one chat pane every Office app renders. It is composed
from the parts of `@ayunis/chat/ui` on the session runtime of
`@ayunis/chat/engine` (`ChatRuntimeProvider`, keyed by the session, with the
signed-in user's `ChatClient` and the notice outlet). The pane owns:

- its query client, and the session cleanup: when the Office session ends, it
  drops the principal's runs, drafts and cache and calls the app's
  `onSessionEnd` once;
- one new chat (`NewChat.Root`, the thread scope without an ID) under a New
  chat heading with a History button, with the app's greeting and starter
  prompts. Its draft stays while the user visits the history: Back to start
  and the empty history's New chat keep it, the conversation's New chat
  clears it. Leaving the new chat for History or a new chat stops a chat
  still being created;
- the open chat (`ThreadProvider` with its ID): the pane's conversation
  header (`chat-pane-conversation-header.tsx`: the title with
  `Thread.AnonymousBadge`, New chat, and `ThreadMenu` with Rename and
  Delete), the messages, and the composer with its notices, or the offer of a
  new chat once the chat's model was withdrawn (`useThreadModel`). A created
  chat opens once its first message is on its way;
- the history (`History.*`) under a heading with Back to start and Sign out;
  it lists only the session's surface's chats. Deleting the open chat shows
  the history;
- the request-failed banner, sign-out on an unauthorized run, the
  chat-unavailable state for a session without the chat scope, the web app's
  theme, and Office's microphone consent for dictation.

An app passes only what differs: the greeting, the starter prompts,
`messageContext` (the current item, captured when the user sends), and its
tools. `tools` are the client tools and tool cards of every chat;
`ThreadTools` is a component around an open chat when its tools depend on the
chat, e.g. on its messages. `testIdPrefix` names the screens' test ids.
`./i18n` holds the pane's own copy (`officeAddin` namespace); the rest comes
from `@ayunis/chat/i18n`. Apps import `./chat-pane.css`, the pane's
scrollbars, through their Tailwind stylesheet.

## Boundaries

Consumers provide their surface client, login path, refresh-token key,
localized auth copy, i18n factory, and their pane content. Workbook, mail,
document and slide behavior stays in the consuming app or its domain package.
Dependency checks prevent this package from importing host apps or the chat
package's internals: it uses only the chat package's public entry points. It
must not grow a generic Office command layer.
