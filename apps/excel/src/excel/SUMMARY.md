# Excel add-in host

`apps/excel` is the thin Excel task-pane host. It owns Office host support,
screen navigation, the current-workbook target indicator, error framing, and
the adapter boundary through which later workbook features use Office.js.

The host creates one `@ayunis/office-addin` runtime with Excel's client, login
path, refresh-token key, API base URL, and i18n factory. The runtime owns
session creation, shared API transport configuration, Office.js readiness,
dialog sign-in, bearer-session restore/refresh/sign-out, and display-language
synchronization. Its signed-in child remains the Excel application boundary
and gives `@ayunis/chat` one narrow `ChatConfig`. The package owns all three
chat screens (`NewChat`, `Conversation`, and `History`), their data access,
composer, timeline, attachments, citations, speech controls, run lifecycle,
and presentation. Excel supplies only its time-aware workbook greetings,
approved starter text, empty typed extension registries, and host events.
Optional Web features are omitted.

`@ayunis/office-addin` owns the canonical brand, authentication state machine,
and signed-out shell. Excel keeps its host support check outside the shared
runtime because Office requirement-set policy is host-specific.
`host/workbook-adapter.ts` owns only the Excel request-context lifetime; later
issues define bounded reads and guarded deterministic writes above it.

The task pane is independently linted, type-checked, built, tested, and
dependency-checked. Its dependency rules reject Web and Outlook implementation
imports. Shared chat translations and styles come from `@ayunis/chat`. Its
public assets contain the generic Ayunis ribbon icons referenced by the Excel
manifest; the manifest itself is rendered and feature-gated by the backend's
Office add-ins module.
