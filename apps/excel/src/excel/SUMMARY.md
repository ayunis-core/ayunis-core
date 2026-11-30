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
and presentation. Excel supplies its time-aware workbook greetings, approved
starter text, one typed `excel__read_range` client-tool registration, the
`create_spreadsheet` proposal card, and host events. Optional Web features are
omitted.

`@ayunis/office-addin` owns the canonical brand, authentication state machine,
and signed-out shell. Excel keeps its host support check outside the shared
runtime because Office requirement-set policy is host-specific.
`host/workbook-adapter.ts` owns only the Excel request-context lifetime and the
two synchronization stages used by bounded reads: metadata is synchronized and
validated before cell contents are queued. `features/read-range` owns explicit
target resolution (selection, named table, A1 range, or values-only used
range), hidden-sheet and size refusal, cell normalization, and the serialized
payload ceiling. The pane requires ExcelApi 1.2 because values-only used-range
reads were introduced there. It reads only in response to the model tool call
and stores no workbook data outside the normal chat result path. Later issues
define guarded deterministic writes above the same adapter.

`features/spreadsheet-proposal` extracts the exact artifact UUID from the
completed `create_spreadsheet` tool result, fetches that artifact through the
Excel token's read-only detail scope, validates the `spreadsheet-v1` shape
through the shared `@ayunis/spreadsheet-format` contract, and renders at most
five rows by five columns. A missing UUID is an
unavailable proposal; the pane never substitutes another artifact through a
thread or title lookup. It reports the eventual new-worksheet target and
formula presence but does not call Office.js or expose an Apply action;
workbook mutation starts in AYC-2148. The proposal registry and the read-range
registry share one workbook adapter instance, so later Apply behavior cannot
silently target another host.

The task pane is independently linted, type-checked, built, tested, and
dependency-checked. Its dependency rules reject Web and Outlook implementation
imports. Shared chat translations and styles come from `@ayunis/chat`. Its
public assets contain the generic Ayunis ribbon icons referenced by the Excel
manifest; the manifest itself is rendered and feature-gated by the backend's
Office add-ins module.
