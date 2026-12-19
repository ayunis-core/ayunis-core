# Artifacts Module

## Purpose

Manages versioned artifacts (documents, diagrams, spreadsheets, JSX components and slide decks) attached to threads. Artifacts are created and updated by AI tools (`create_document`, `update_document`, `edit_document`, `create_jsx`, `update_jsx`, `edit_jsx`, …) or by users via the WYSIWYG editor. Each modification creates a new version, enabling full version history with revert capability. Document artifacts can also be linked to an optional organization letterhead for DOCX and PDF exports.

## Domain Concepts

- **Artifact** — A named, typed artifact belonging to a thread and user. Tracks the current version number; only document artifacts can have an optional `letterheadId` used for DOCX and PDF exports.
- **DocumentArtifact** — An artifact whose version content is sanitized HTML and may be exported to DOCX or PDF.
- **DiagramArtifact** — An artifact whose version content is stored without document HTML sanitization or spreadsheet normalization.
- **SpreadsheetArtifact** — An artifact whose version content is validated and canonicalized `spreadsheet-v1` JSON.
- **JsxArtifact** — An artifact whose version content is the JSX source of a self-contained React component, stored as-is; the frontend renders it in a sandboxed iframe.
- **DeckArtifact** — A presentation (AYC-2629). Its version content is `{ slides: [{ id, code }] }`, the ordered slides, each one JSX module the frontend renders in the sandbox's deck mode. The `DeckContent` value object (`domain/value-objects/deck-content.ts`) parses, validates and serializes it (at least one and at most 50 slides, unique slide IDs, at most 12,000 characters of code per slide and the ~512K characters of a version; errors in `domain/deck-content.errors.ts` say how to shrink the deck), gives each new slide a random ID no other slide of the deck has (nor one the same call deleted), and applies slide operations.
- **ArtifactVersion** — An immutable snapshot of an artifact's serialized content at a specific version number. The content representation depends on the artifact type, and each version tracks who authored it (user or assistant). A JSX version also names the datasets it reads (`datasetNames`).
- **ArtifactDataset** — Named data a JSX artifact or a deck reads (`artifact_datasets`, AYC-2600). Datasets belong to the artifact, not to a version, and are not copied per version; binding a name again replaces the dataset for every version that names it. Origins: `upload` (rows copied once from a chat's CSV data source, so the dataset outlives the chat and source cleanup), `inline` (small data the model writes) and `spreadsheet` (a live link to a spreadsheet artifact, read when the artifact is viewed). Rows reach JSX code keyed by column name, so every dataset's column names are made unique (`domain/unique-column-names.ts`: repeats get " 2", " 3", …, blank headers become "Column N"), in copied data, in the live read of a linked spreadsheet and in `inspect_data`.
- **ArtifactImage** — An image a deck shows by name (`artifact_images`, AYC-2632): a copy of an uploaded or generated chat image's bytes in object storage, so it no longer depends on the message image or generated image it came from (their cleanup and deletion don't touch it). Images belong to the deck, not to a version, like datasets; binding a name again replaces the image for every version and gives it a new row ID. Only PNG, JPEG and WebP.
- **ArtifactType** — Enum distinguishing `DOCUMENT`, `DIAGRAM`, `SPREADSHEET`, `JSX` and `DECK` artifacts.
- **AuthorType** — Enum distinguishing whether a version was created by a `USER` or `ASSISTANT`.

## Architecture

```text
artifacts/
├── domain/
│   ├── artifact.entity.ts
│   ├── artifact-version.entity.ts
│   ├── artifact-content.errors.ts
│   ├── deck-content.errors.ts
│   ├── artifacts.constants.ts
│   └── value-objects/
│       ├── artifact-type.enum.ts
│       ├── author-type.enum.ts
│       ├── deck-content.ts
│       └── spreadsheet-content.ts
├── application/
│   ├── artifacts.errors.ts
│   ├── ports/
│   │   ├── artifacts-repository.port.ts
│   │   └── spreadsheet-export.port.ts
│   ├── use-cases/
│   │   ├── apply-deck-operations/
│   │   ├── apply-edits-to-artifact/
│   │   ├── create-artifact/
│   │   ├── update-artifact/
│   │   ├── find-artifacts-by-thread/
│   │   ├── find-artifacts-by-workspace/
│   │   ├── find-artifact-with-versions/
│   │   ├── find-artifact-data/
│   │   ├── find-artifact-image/
│   │   ├── revert-artifact/
│   │   └── export-artifact/
│   └── util/
│       ├── add-version-with-retry.util.ts
│       ├── evaluate-spreadsheet.util.ts
│       ├── prepare-content-for-write.util.ts
│       └── spreadsheet-values.util.ts
│   ├── models/          # dataset bindings and the data read model
│   └── services/
│       ├── artifact-dataset-binding.service.ts
│       └── artifact-image-binding.service.ts
├── infrastructure/
│   ├── adapters/
│   │   ├── fast-formula-parser.d.ts
│   │   └── export/
│   │       ├── xlsx-spreadsheet-export.service.ts
│   │       └── xlsx-default-sheet-format.ts
│   └── persistence/local/
│       ├── schema/
│       ├── mappers/
│       ├── local-artifacts.repository.ts
│       └── local-artifacts-repository.module.ts
├── presenters/http/
│   ├── artifacts.controller.ts
│   ├── dtos/
│   └── mappers/
└── artifacts.module.ts
```

## Dependencies

- **ThreadsModule** — Imported for thread ownership validation when creating artifacts
- **WorkspacesModule** — Imported for workspace membership validation when listing artifacts
- **LetterheadsModule** — Imported for letterhead validation when creating or updating artifacts and for resolving an artifact's letterhead during export
- **StorageModule** — Imported for downloading letterhead PDFs during export, and for storing, serving and deleting deck images
- **DocumentsModule** — Imported for `ExportDocumentUseCase`, which turns document HTML into DOCX or PDF and applies the organization's typography defaults, and for the shared HTML sanitizer used before storage

## Ports

- **ArtifactsRepository** — CRUD for artifacts and versions; also resolves artifacts by id with only their current version (`findWithCurrentVersionByIds`, same access rule as `findById`)
- **ArtifactDatasetsRepository** — Datasets of an artifact: summaries without rows for limit checks, lookup by names, and upserts/removals that join the ambient transaction
- **ArtifactImagesRepository** — Images of a deck: list, lookup by name, and replacements/removals that join the ambient transaction
- **SpreadsheetExportPort** — Converts validated spreadsheet content to XLSX or CSV buffers

## Key Behaviors

- Creating an artifact also creates version 1
- Creating an artifact can optionally attach a validated `letterheadId`
- Updating an artifact adds a new version and increments `currentVersionNumber`
- Updating can also change or clear the letterhead without creating a new version when only the letterhead assignment changes
- Applying edits performs search-and-replace patches on the current content, creating a new version (errors on ambiguous or missing matches). An optional `expectedType` refuses an artifact of another type (`ARTIFACT_TYPE_MISMATCH`), and the new version is written only on top of the version the edits were computed from, so a version saved in the meantime fails the edit instead of being overwritten
- Reverting copies content from a target version into a new version (non-destructive)
- Deleting a thread cascade-deletes all its artifacts and versions
- DOCX and PDF export resolve the artifact's letterhead, download its PDFs from storage and pass them with the letterhead's font overrides to the documents module's `ExportDocumentUseCase` (rendering, compositing and typography defaults are described in the documents summary). If the letterhead cannot be resolved or downloaded, the document is exported without background; the letterhead's font overrides still apply when only the download fails
- If PDF letterhead compositing fails, export retries once without the letterhead; a renderer timeout (`DOCUMENT_EXPORT_TIMEOUT`, 504) is not retried
- Spreadsheet export delegates to `SpreadsheetExportPort`; XLSX preserves original formula-cell provenance through PII de-anonymization and emits live formulas only after successful local evaluation and dependency validation, while unsupported formulas remain text and CSV formula-like values are neutralized
- XLSX export applies one fixed default format: columns sized to their displayed text (computed formula results, capped at 60), wrapped cells for text that doesn't fit or has line breaks, top alignment and a frozen header row. No row heights are written so spreadsheet apps grow wrapped rows on open
- Document HTML sanitization (XSS prevention, `sanitizeHtmlContent` from `src/common/util`) before storage and export
- Spreadsheet content uses the versioned `spreadsheet-v1` JSON contract owned by `@ayunis/spreadsheet-format`; the `SpreadsheetContent` value object parses, validates and serializes it, mapping its shared shape, size, formula-length, and row-canonicalization failures to the artifact content errors in `domain/artifact-content.errors.ts`, and formulas remain inert until export
- Diagram and JSX content is stored without document HTML or spreadsheet normalization; deck content goes through `DeckContent`
- **Deck operations (AYC-2629).** `ApplyDeckOperationsUseCase` (exported) applies add (at a position, default the end), replace, edit (search and replace inside one slide, refusing a missing or ambiguous match), delete and move to the deck's current version and saves the result as one version through `UpdateArtifactUseCase`, only on top of the version it read: a stale `expectedVersionNumber` and a version saved in the meantime fail. Operations run in order on the deck the previous ones left; slide IDs stay, and slides no operation names keep byte-identical code. The result names the new version, the slide order and the added, changed, deleted and moved slides. Deleting every slide is refused
- Content size validation (max ~512K characters) on create and update
- Thread ownership verification when creating artifacts
- Artifact lookups by id or by thread (detail, update, edits, revert, export, thread list) require, for an artifact in a workspace chat, that its creator is still a member of the workspace; the repository applies the same `workspace_members` condition as the threads module's chat queries. Workspace listings check membership through `AssertWorkspaceReadAccessUseCase` before filtering by user
- Token surfaces default-deny artifact routes. The read-only detail endpoint requires `artifacts:read`, granted to the feature-gated Excel surface so its proposal card can inspect the exact artifact ID returned by `create_spreadsheet`; Outlook is not granted this scope. Existing user and workspace ownership checks still apply after the surface check.
- Workspace artifact listings ignore unsupported legacy discriminator values
- Retry-on-conflict logic for version number uniqueness (unique constraint + up to 3 retries)
- **Datasets (AYC-2600).** `create`, `update` and `apply edits` accept dataset bindings for JSX artifacts and decks (`DATASET_ARTIFACT_TYPES`, `ArtifactDatasetBindingService`; other types refuse them with `ARTIFACT_DATASETS_NOT_SUPPORTED`). A binding replaces the dataset of its name; `removeDatasets` deletes datasets; names not mentioned stay bound, and the new version's `datasetNames` are the current version's names plus the bound ones minus the removed ones. Dataset writes commit in the transaction of the version they belong to, so a version conflict leaves them unchanged; a revert copies the target version's names. A spreadsheet link must point to a spreadsheet the writing user can open. Limits: a copied dataset holds at most 200,000 cells and 4 MB, inline data at most 1,000 cells and 32 KB, and an artifact at most 20 datasets and 8 MB of copied data; violations fail with errors that tell the model how to shrink the data
- **`GET /artifacts/:id/data?version=`** (`FindArtifactDataUseCase`) returns the datasets a version of a JSX artifact or a deck reads, in binding order. Access to the artifact is checked first (404 otherwise); linked spreadsheets are then resolved in one query with the viewer's own access, their current version evaluated with `evaluate-spreadsheet.util.ts`. A link whose spreadsheet was deleted (`ON DELETE SET NULL`), is not accessible to the viewer or cannot be evaluated, and a name whose dataset was removed later, come back `unavailable`; the other datasets are unaffected. Values are returned as stored, so spreadsheet content written in anonymous chats keeps its PII tokens, as in the artifact detail endpoint
- **Images (AYC-2632).** `create` and `update` (and so `ApplyDeckOperationsUseCase`) accept image bindings `{ name, data, contentType }` and `removeImages` for decks (`IMAGE_ARTIFACT_TYPES`; other types refuse them with `ARTIFACT_IMAGES_NOT_SUPPORTED`). `ArtifactImageBindingService` validates them and uploads each image as a new object before the version is written, since an upload can't join its transaction (`CreateArtifactUseCase` writes inside `@Transactional()` only after that); the image rows commit with the version, so a version conflict leaves them unchanged. A write that fails deletes the objects it uploaded; a saved one deletes the objects of the images it replaced or removed (best effort: a leftover stays until the chat is deleted). Objects live at `<orgId>/<threadId>/artifacts/<artifactId>/images/<imageId>.<ext>`: decks are deleted with their chat (the `artifactId` FK cascades the rows), and every way a chat is deleted (by its creator, retention, user and workspace deletion) purges `<orgId>/<threadId>/`; the org purge covers `<orgId>/`. The extra segments keep them out of the orphaned message-image cleanup, which only reads `<orgId>/<threadId>/<messageId>/<file>`. Once AYC-1973 makes artifacts independent of chats, the images move with that ownership. Limits: 10 MB per image, 16 images and 50 MB per deck; violations fail with errors that tell the model what to remove or shrink. Removing a name the deck doesn't have fails with `ARTIFACT_IMAGE_NOT_BOUND`, listing the bound names
- **`GET /artifacts/:id/images/:name`** (`FindArtifactImageUseCase`) streams a deck's image with its stored type, `Content-Disposition: inline` and `X-Content-Type-Options: nosniff`. Access to the artifact is checked first with the rule of the data endpoint (404 otherwise); a name the deck doesn't hold, an artifact of another type and a missing object answer 404 `ARTIFACT_IMAGE_NOT_FOUND`. `GET /artifacts/:id/data` lists a deck's images (`images`: ID, name, type and size; empty for JSX artifacts), so the viewer knows what to fetch and can cache the bytes by ID
- `FindSpreadsheetValuesUseCase` (exported) returns the evaluated current values of a spreadsheet artifact the user can open, for the tools module's `inspect_data`

Persistence adapters participating in synchronous `@Transactional()` paths resolve repositories through the ambient CLS transaction host at call time, with default-repository fallback for callers outside CLS. See [transaction enrollment](../../../TRANSACTIONS.md) for the convention and review checklist.
