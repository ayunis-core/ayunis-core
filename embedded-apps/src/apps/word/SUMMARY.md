# Word add-in host

`apps/word` holds the entry point (`index.tsx`, `office.ts`), translations, assets
and the signed-in pane UI. Host adapters and tools live in
`features/word-document` (`context/`, `host/` and `tools/`); host and tool paths below are relative to that folder.
Only `apps/word` may import it (`pnpm deps:check`).

Word owns startup compatibility, localized chat content and outer pane framing.
It requires WordApi 1.1 and an Office sign-in dialog. The runtime check runs before
the auth shell can restore a session. Document operations must check their own
requirement sets when introduced.

`shared/office` owns the Office startup runtime, browser sign-in handoff,
authenticated transport, token storage, refresh, sign-out and session identity.
Its Word client presents the Word surface's own token to Core.
the embedded conversation UI owns the authenticated run endpoints, narrow configuration,
session cache, drafts, navigation state, and the New Chat, Conversation and
History screens. Word provides localized data and displays the selected screen
through `CompactChat`. Word registers its typed `word__read_document` executor
with the shared client-tool lifecycle.

The executor uses WordApi 1.1 to read the selected range or document body
only for an outstanding tool call. It decodes Word's OOXML into paragraphs,
headings, nested list items and table cells. It sends at most 30,000 serialized
characters including metadata. Empty or oversized targets return guidance
without partial content. Raw OOXML and local document URLs stay in the pane.

A successful selection read returns an opaque snapshot ID. At most 20
snapshots retain a Word-tracked range, local document identity and a SHA-256
fingerprint of the structured content for future rewrite validation. They are
released on eviction and signed-in pane teardown. The tool result itself is
retained in its chat thread under Core's existing anonymization and retention
policy.

Word registers preview cards for the Core `create_document` and
`update_document` tools. Each card reads the exact artifact ID from the tool
result and renders its referenced version after checking the artifact and thread
identities. The bounded preview preserves document structure and displays link
labels without loading resources from the artifact.

On WordApi 1.3 hosts, the proposal card captures a collapsed insertion point
at the end of the current selection and offers inline confirmation. At
confirmation Word refetches the artifact, checks its ID, thread and current
version, then rechecks the tracked position and editability. Word inserts
the HTML with one host write and releases the tracked range. The insertion
uses the document’s current Track Changes setting.

The production build serves both entry documents and assets under `/word/` and
calls the same-origin `/api`. Core's boot-time Word feature flag controls that
surface. The development API base can be provided through `VITE_API_BASE_URL`.
