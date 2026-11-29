# Excel add-in host

`apps/excel` is the thin Excel task-pane host. It owns Office host support,
screen navigation, the current-workbook target indicator, error framing, and
the adapter boundary through which later workbook features use Office.js.

The host configures the shared API client once with the Office bearer session
and gives `@ayunis/chat` one narrow `ChatConfig`. The package owns all three
chat screens (`NewChat`, `Conversation`, and `History`), their data access,
composer, timeline, attachments, citations, speech controls, run lifecycle,
and presentation. Excel supplies only its time-aware workbook greetings,
approved starter text, empty typed extension registries, and host events.
Optional Web features are omitted.

`@ayunis/office-addin` owns Office readiness, dialog authentication, session
restore/refresh/sign-out, locale selection, and the signed-out shell.
`host/workbook-adapter.ts` owns only the Excel request-context lifetime; later
issues define bounded reads and guarded deterministic writes above it.

The task pane is independently linted, type-checked, built, tested, and
dependency-checked. Its dependency rules reject Web and Outlook implementation
imports. Shared chat translations and styles come from `@ayunis/chat`.
