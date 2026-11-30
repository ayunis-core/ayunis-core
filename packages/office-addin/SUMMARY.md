# Shared Office add-in foundation

`@ayunis/office-addin` contains platform plumbing shared by the Outlook, Excel,
Word, and PowerPoint task panes:

- Office.js readiness, context access, display language, and dialog capability
- Office dialog sign-in and same-origin session handoff
- Cookie-free bearer sessions with serialized refresh and surface-specific
  refresh-token storage
- A host-neutral runtime that creates the session and sign-in dialog, configures
  the shared API transport once, and synchronizes the Office display language
- The canonical Ayunis brand, authentication state machine, and signed-out shell

Consumers provide their surface client, login path, refresh-token key,
localized copy, i18n factory, and signed-in application. Workbook, mail,
document, slide, chat, and model behavior stays in the consuming app or its
domain package. Dependency checks prevent this package from importing host apps
or the chat package; it must not grow a generic Office command layer.
