# Shared Office add-in foundation

`@ayunis/office-addin` contains platform plumbing shared by the Outlook, Excel,
Word, and PowerPoint task panes:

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
  webview’s capture API. When the host itself fails the consent call
  (`GeneralException`, as Excel on the web currently does), the pane explains
  that dictation is unavailable instead of reporting a denial. The caller
  supplies localized copy and handles recording.

Consumers provide their surface client, login path, refresh-token key,
localized copy, i18n factory, and signed-in application. Workbook, mail,
document, slide, chat, and model behavior stays in the consuming app or its
domain package. Dependency checks prevent this package from importing host apps
or the chat package; it must not grow a generic Office command layer.
