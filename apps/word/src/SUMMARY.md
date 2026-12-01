# Word add-in host

Word owns startup compatibility, localized chat content and outer pane framing.
It requires WordApi 1.1 and an Office sign-in dialog. The runtime check runs before
the auth shell can restore a session. Document operations must check their own
requirement sets when introduced.

`@ayunis/office-addin` owns the Office startup runtime, browser sign-in handoff,
authenticated transport, token storage, refresh, sign-out and session identity.
Its Word client presents the Word surface's own token to Core.
`@ayunis/chat` owns the authenticated run endpoints, narrow configuration,
session cache, drafts, navigation state, and the New Chat, Conversation and
History screens. Word provides localized data and displays the selected screen
through `CompactChat` without enabling any optional extensions.

The production build serves both entry documents and assets under `/word/` and
calls the same-origin `/api`. Core's boot-time Word feature flag controls that
surface. The development API base can be provided through `VITE_API_BASE_URL`.
