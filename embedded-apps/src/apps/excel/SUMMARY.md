# Excel add-in host

`apps/excel` holds the entry point (`index.tsx`, `office.ts`), translations, assets
and the signed-in pane UI. Host adapters and tools live in
`features/excel-workbook` (`api/`, `host/`, `lib/`, `model/`, `shared/` and `tools/`); host and tool paths below are relative to that folder.
Only `apps/excel` may import it (`pnpm deps:check`).

`embedded-apps/src/apps/excel` is the thin Excel task-pane host. It owns Office host support,
the pane frame, and the adapter boundary through which
workbook features use Office.js.

The host creates one `shared/office` runtime with Excel's client, login
path, refresh-token key, API base URL, and i18n factory. The runtime owns
session creation, shared API transport configuration, Office.js readiness,
dialog sign-in, bearer-session restore/refresh/sign-out, and display-language
synchronization. Its signed-in child remains the Excel application boundary
and gives the embedded conversation UI a session, content and frame through `CompactChat`.
The shared pane owns the session cache, drafts, navigation and cleanup,
including the host's snapshot cleanup callback. The package owns all three
chat screens (`NewChat`, `Conversation`, and `History`), their data access,
composer, timeline, attachments, citations, speech controls, run lifecycle,
and presentation. Excel supplies its time-aware workbook greetings, approved
starter text, one typed `excel__read_range` client-tool registration, the
`create_spreadsheet` proposal card, the `excel__edit_worksheet` edit card, the
`excel__delete_worksheet` deletion card, and host events. Optional Web features are
omitted.

`shared/office` owns the canonical brand, authentication state machine,
and signed-out shell. Excel keeps its host support check outside the shared
runtime because Office requirement-set policy is host-specific.
`host/workbook-adapter.ts` owns only the Excel request-context lifetime and the
two synchronization stages used by bounded reads: metadata is synchronized and
validated before cell contents are queued. Write strategies own their bounded
synchronization and cleanup inside the same request context.
`tools/read-range` owns explicit target resolution (selection, named table,
A1 range, or values-only used range), hidden-sheet and size refusal, cell
normalization, and the serialized payload ceiling. The pane requires ExcelApi
1.2 because values-only used-range reads were introduced there. It reads only
in response to the model tool call.

Named-table reads return visible headings in `headers`, their worksheet row
in `headerRow`, and the rows below the heading in `cells`. The source snapshot
keeps the complete range so Apply can still verify the original heading and
every cell before writing.

`tools/spreadsheet-proposal` extracts the exact artifact UUID from the
completed `create_spreadsheet` tool result, fetches that artifact through the
Excel token's read-only detail scope, validates the `spreadsheet-v1` shape
through the shared `@ayunis/spreadsheet-format` contract, retains the complete
validated content for an approved write, and renders at most five rows by five
columns. A missing UUID is an
unavailable proposal; the pane never substitutes another artifact through a
thread or title lookup. The user must explicitly confirm Apply; the pipeline
then refetches the exact artifact and refuses a missing, invalid, or changed
version before any write.

`tools/spreadsheet-apply` owns the proposal card, single reusable Apply
pipeline, and exhaustive target registry. Each registry entry supplies the
same `prepare`/`apply` strategy contract plus data-only button, confirmation,
and result metadata. The router dispatches each target kind to its registered
strategy. Shared controls render the prepared destination and replace the
proposal sample with the changed-cell preview when a source target supplies
those details. `tools/spreadsheet-proposal` owns the lower-level artifact
model. The new-worksheet strategy creates a collision-safe worksheet,
writes values and formulas in bounded row batches, creates and autofits an Excel
table, selects the result, and reports the worksheet name. A failed partial
write attempts to delete only the newly created worksheet and never reports
success. Its selected-range strategy treats the current single cell as an
anchor, previews the exact target rectangle, and revalidates selection,
occupancy, protection, visibility, merged cells, and table overlap immediately
before writing. Occupancy includes dynamic-array spill values, and the target
must not touch an existing table that Excel could auto-expand into it. Safe
merged-area inspection requires ExcelApi 1.13; older hosts
keep the new-worksheet path and receive actionable guidance for selected-range
insertion. Both strategies share the same proposal writer, inline confirmation,
artifact revalidation, and result lifecycle. The proposal registry, read-range
registry, and Apply pipeline share one workbook adapter instance, so no action
can silently target another host.

Every successful bounded read also captures a bounded, in-memory source
snapshot and returns its opaque ID in the normal tool result. When
`create_spreadsheet` echoes that ID as structured provenance, the guarded
source-range strategy previews the exact replacement or right-side expansion
rectangle and its proposed cell changes in the inline confirmation. Users can
select a changed column and page through its proposed values and formulas at
worksheet coordinates. The preview comes from the same plan used to apply the
edit. The strategy requires the same rows and at least the same columns,
re-resolves and fingerprints the original source immediately
before Apply, and refuses stale, resized, protected, filtered, merged, spilled,
occupied-expansion targets or targets overlapping or touching unrelated tables.
Existing Excel tables are identified by their stable Office ID and resized in
place. The source planner compares raw workbook content and writes only changed
or new cells, encoding literal strings separately from formulas. Source-backed
formulas keep their worksheet coordinates and can only be applied to the
original range. Standalone proposals still use artifact-local A1 references.
A proposal with any formula that is not `isSameSheetFormula` is refused before
any target is offered (AYC-2260), since persisted artifacts may predate the
backend check.
Partial writes restore the touched cells and the original table size. Snapshot state is
cleared with the signed-in pane runtime and is never persisted as a second
workbook-content store.

`tools/worksheet-edit` owns the `excel__edit_worksheet` card (AYC-2228).
The tool is not in the client-tool registry, so nothing runs when the model
calls it: the card shows the requested cells, column widths, and new name, and
Review reads the worksheet. Review refuses a missing, hidden, or protected
worksheet, a new name another worksheet uses (case-insensitive; a case-only
rename is allowed), values that do not match the range, an edit the worksheet
already matches, any `{{pii:…}}` token the thread's masks cannot resolve or that
sits inside a formula, and any formula that is not `isSameSheetFormula` (from
`@ayunis/spreadsheet-format`). Edit formulas may only use cells of the edited
worksheet (inside Excel's grid) and an allowlist of common built-in
functions; other sheets, tables, defined, LET/LAMBDA or non-ASCII names,
workbooks, quoted or path syntax, and add-in or outward functions are refused
instead of parsed. Cross-sheet tables go
through `create_spreadsheet` proposals. The
parser repeats the backend's address, column, width, name and cell limits,
because a call the backend rejected still renders.
The card offers Review only once Core stored the accepted-call result for the
tool call; a call the backend rejected shows as unavailable. Strict providers'
`null` placeholders count as omitted. Edits need ExcelApi 1.7 (worksheet
lookup, column ranges, deletion events), and cell writes 1.13. Review binds
to the worksheet's ID and fingerprints its name, the target cells' formulas
and the requested column widths. Apply looks the worksheet up by that ID and
refuses when any of these changed, or when the worksheet was deleted since
Review (`worksheet-deletions.ts` listens to `onDeleted`, because Excel for
Mac can reuse a deleted worksheet's ID). Which cells hold formulas comes from
Excel (`getSpecialCellsOrNullObject`), so rollback restores a formula even
when its result equals its own text. A new name is checked against Excel's
rules after anonymization tokens are resolved.
A cell edit also refuses targets where Excel would change cells outside the
confirmed grid: spill ranges, merged areas, cells that touch a table Excel
could extend, and formulas written into a table column. Like the source-range
path, it needs ExcelApi 1.13; older hosts can still rename and resize. The
inline confirmation lists the changed cells with current and new content.
Apply reads the worksheet again and refuses it if the reviewed cells changed.
It writes only the changed cells and keeps literal strings as text. It syncs
before checking for a new spill and before autofit, so widths measure the
new contents, then renames last. A new spill or an Excel rejection restores
the cells, column widths, and name.

The same feature owns the `excel__delete_worksheet` card (AYC-2227). Like the
edit card, it offers Review only for an accepted call and needs ExcelApi 1.7.
Review refuses a missing or hidden worksheet and the only visible worksheet,
and the confirmation names the range with content or formatting, or says that
there is none. Apply deletes the reviewed worksheet ID, and refuses if that
worksheet was deleted since Review (shared `worksheet-deletions.ts`), or if
its name or used range changed. A deletion Excel rejects (for example, in a workbook with a
protected structure) is reported. The card cannot restore a deleted worksheet.
Both cards share `useReviewedChange`: Review and Apply are separate clicks,
and only one action runs at a time.

The embedded project is linted, type-checked, built, tested, and
dependency-checked. Its dependency rules reject Web and Outlook implementation
imports. The pane delegates microphone consent to `shared/office` on
supported web clients before the shared chat records. The first grant offers a user-initiated
reload, so the pane stays open while a draft is being edited. Shared chat
translations and styles come from the embedded conversation UI. Its
public assets contain the generic Ayunis ribbon icons referenced by the Excel
manifest; the manifest itself is rendered and feature-gated by the backend's
Office add-ins module.
