# Artifacts Module

## Purpose

Manages versioned artifacts (documents, diagrams, and spreadsheets) attached to threads. Artifacts are created and updated by AI tools (`create_document`, `update_document`, `edit_document`) or by users via the WYSIWYG editor. Each modification creates a new version, enabling full version history with revert capability. Document artifacts can also be linked to an optional organization letterhead for DOCX and PDF exports.

## Domain Concepts

- **Artifact** — A named, typed artifact belonging to a thread and user. Tracks the current version number; only document artifacts can have an optional `letterheadId` used for DOCX and PDF exports.
- **DocumentArtifact** — An artifact whose version content is sanitized HTML and may be exported to DOCX or PDF.
- **DiagramArtifact** — An artifact whose version content is stored without document HTML sanitization or spreadsheet normalization.
- **SpreadsheetArtifact** — An artifact whose version content is validated and canonicalized `spreadsheet-v1` JSON.
- **ArtifactVersion** — An immutable snapshot of an artifact's serialized content at a specific version number. The content representation depends on the artifact type, and each version tracks who authored it (user or assistant).
- **ArtifactType** — Enum distinguishing `DOCUMENT`, `DIAGRAM`, and `SPREADSHEET` artifacts.
- **AuthorType** — Enum distinguishing whether a version was created by a `USER` or `ASSISTANT`.

## Architecture

```text
artifacts/
├── domain/
│   ├── artifact.entity.ts
│   ├── artifact-version.entity.ts
│   ├── artifact-content.errors.ts
│   ├── artifacts.constants.ts
│   └── value-objects/
│       ├── artifact-type.enum.ts
│       ├── author-type.enum.ts
│       └── spreadsheet-content.ts
├── application/
│   ├── artifacts.errors.ts
│   ├── ports/
│   │   ├── artifacts-repository.port.ts
│   │   └── spreadsheet-export.port.ts
│   ├── services/
│   │   └── user-content-masking.service.ts
│   ├── use-cases/
│   │   ├── apply-edits-to-artifact/
│   │   ├── create-artifact/
│   │   ├── update-artifact/
│   │   ├── find-artifacts-by-thread/
│   │   ├── find-artifacts-by-workspace/
│   │   ├── find-artifact-with-versions/
│   │   ├── revert-artifact/
│   │   └── export-artifact/
│   └── util/
│       ├── add-version-with-retry.util.ts
│       ├── evaluate-spreadsheet.util.ts
│       └── prepare-content-for-write.util.ts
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

- **ThreadsModule** — Imported for thread ownership validation when creating artifacts and for the chat's anonymous flag on user saves
- **ThreadPiiMasksModule** — Imported to mask user saves in anonymous chats and to resolve placeholders on export
- **WorkspacesModule** — Imported for workspace membership validation when listing artifacts
- **LetterheadsModule** — Imported for letterhead validation when creating or updating artifacts and for resolving an artifact's letterhead during export
- **StorageModule** — Imported for downloading letterhead PDFs during export
- **DocumentsModule** — Imported for `ExportDocumentUseCase`, which turns document HTML into DOCX or PDF and applies the organization's typography defaults, and for the shared HTML sanitizer used before storage

## Ports

- **ArtifactsRepository** — CRUD for artifacts and versions
- **SpreadsheetExportPort** — Converts validated spreadsheet content to XLSX or CSV buffers

## Key Behaviors

- Creating an artifact also creates version 1
- Creating an artifact can optionally attach a validated `letterheadId`
- Updating an artifact adds a new version and increments `currentVersionNumber`
- Updating can also change or clear the letterhead without creating a new version when only the letterhead assignment changes
- User-authored content (`AuthorType.USER` on create or update) of an artifact whose chat is anonymous is masked through the chat's mask dictionary (`AnonymizeTextForThreadUseCase`) before it is stored, so the model never reads a real value a user typed. Documents and diagrams are masked as a whole; spreadsheets per header and string cell, with formulas untouched and strings the current version already stores skipped. Existing `{{pii:…}}` placeholders are kept. If masking fails or the chat cannot be found, the save fails and no version is stored. Assistant writes already contain placeholders and are stored as is
- The HTTP API always writes as `AuthorType.USER`; clients cannot choose the author. Only the artifact tool handlers write as `AuthorType.ASSISTANT`
- Applying edits performs search-and-replace patches on the current content, creating a new version (errors on ambiguous or missing matches)
- Reverting copies content from a target version into a new version (non-destructive)
- Deleting a thread cascade-deletes all its artifacts and versions
- DOCX and PDF export resolve the artifact's letterhead, download its PDFs from storage and pass them with the letterhead's font overrides to the documents module's `ExportDocumentUseCase` (rendering, compositing and typography defaults are described in the documents summary). If the letterhead cannot be resolved or downloaded, the document is exported without background; the letterhead's font overrides still apply when only the download fails
- If PDF letterhead compositing fails, export retries once without the letterhead; a renderer timeout (`DOCUMENT_EXPORT_TIMEOUT`, 504) is not retried
- Spreadsheet export delegates to `SpreadsheetExportPort`; XLSX preserves original formula-cell provenance through PII de-anonymization and emits live formulas only after successful local evaluation and dependency validation, while unsupported formulas remain text and CSV formula-like values are neutralized
- XLSX export applies one fixed default format: columns sized to their displayed text (computed formula results, capped at 60), wrapped cells for text that doesn't fit or has line breaks, top alignment and a frozen header row. No row heights are written so spreadsheet apps grow wrapped rows on open
- Document HTML sanitization (XSS prevention, `sanitizeHtmlContent` from `src/common/util`) before storage and export
- Spreadsheet content uses the versioned `spreadsheet-v1` JSON contract owned by `@ayunis/spreadsheet-format`; the `SpreadsheetContent` value object parses, validates and serializes it, mapping its shared shape, size, formula-length, and row-canonicalization failures to the artifact content errors in `domain/artifact-content.errors.ts`, and formulas remain inert until export
- Diagram content is stored without document HTML or spreadsheet normalization
- Content size validation (max ~512K characters) on create and update
- Thread ownership verification when creating artifacts
- Artifact lookups by id or by thread (detail, update, edits, revert, export, thread list) require, for an artifact in a workspace chat, that its creator is still a member of the workspace; the repository applies the same `workspace_members` condition as the threads module's chat queries. Workspace listings check membership through `AssertWorkspaceReadAccessUseCase` before filtering by user
- Token surfaces default-deny artifact routes. The read-only detail endpoint requires `artifacts:read`, granted to the feature-gated Excel surface so its proposal card can inspect the exact artifact ID returned by `create_spreadsheet`; Outlook is not granted this scope. Existing user and workspace ownership checks still apply after the surface check.
- Workspace artifact listings ignore unsupported legacy discriminator values
- Retry-on-conflict logic for version number uniqueness (unique constraint + up to 3 retries)

Persistence adapters participating in synchronous `@Transactional()` paths resolve repositories through the ambient CLS transaction host at call time, with default-repository fallback for callers outside CLS. See [transaction enrollment](../../../TRANSACTIONS.md) for the convention and review checklist.
