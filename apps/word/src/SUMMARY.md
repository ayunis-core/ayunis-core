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
policy. Word does not index documents or write to them.

Word registers preview cards for the Core `create_document` and
`update_document` tools. Each card reads the exact artifact ID from the tool
result and renders its referenced version after checking the artifact and thread
identities. The bounded preview preserves document structure and displays link
labels without loading resources from the artifact.

The production build serves both entry documents and assets under `/word/` and
calls the same-origin `/api`. Core's boot-time Word feature flag controls that
surface. The development API base can be provided through `VITE_API_BASE_URL`.
