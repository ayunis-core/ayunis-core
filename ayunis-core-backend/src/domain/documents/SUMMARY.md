# Documents Module

## Purpose

Turns HTML into a Word (DOCX) or PDF document in the organization's typography, optionally on a letterhead, and owns the organization's document defaults. Other modules only provide the HTML and, where they have one, the letterhead.

## Domain Concepts

- **DocumentTypography** — Font family (one of `DOCUMENT_FONT_FAMILIES`) and font size in points (`MIN_DOCUMENT_FONT_SIZE_PT`–`MAX_DOCUMENT_FONT_SIZE_PT`); either may be null when nothing is chosen. `document-typography.ts` decides which value wins, per field: `inheritTypography` takes the override, then the organization's default; `resolveTypography`, called by both exporters, falls back to Arial 12 pt.
- **Document defaults** — The organization's `DocumentTypography`, stored per org in `org_document_defaults`.
- **LetterheadConfig** — What a letterhead contributes to an export: the first-page PDF, an optional continuation-page PDF and the margins of both page types. The letterheads module owns letterheads; artifacts and letterheads build this from one.

## Architecture

```text
documents/
├── domain/value-objects/
│   ├── document-typography.ts
│   └── letterhead-config.ts
├── application/
│   ├── documents.errors.ts
│   ├── ports/
│   │   ├── document-defaults.repository.port.ts
│   │   └── document-export.port.ts
│   └── use-cases/
│       ├── export-document/
│       ├── get-document-defaults/
│       └── update-document-defaults/
├── infrastructure/
│   ├── export/                  # HtmlDocumentExportService and its DOCX/PDF helpers
│   └── persistence/local/       # org_document_defaults record and repository
├── presenters/http/
│   ├── document-defaults.controller.ts
│   └── dtos/document-typography.dto.ts
└── documents.module.ts
```

## Dependencies

None on other domain modules. The org is read from the request context.

## Ports

- **DocumentDefaultsRepository** — Reads and upserts an organization's document defaults.
- **DocumentExportPort** — HTML to DOCX or PDF, implemented by `HtmlDocumentExportService`.

## Key Behaviors

- `ExportDocumentUseCase({ html, format, letterhead?, typographyOverride?, continuationPageHtml? })` is the module's only export entry point. Each override field that is null or omitted falls back to the organization's default. Used by artifacts (artifact export), letterheads (preview sample letter) and recordings (summary download).
- HTML is sanitized (`sanitizeHtmlContent` in `src/common/util`, also used by artifacts before storage) before it is rendered.
- PDF rendering uses headless Chromium, blocks every non-`data:` request, waits only for the load event and reports a renderer timeout as `DOCUMENT_EXPORT_TIMEOUT` (504). With a letterhead, CSS `@page` rules set the first and continuation margins on A4, the content is composited onto the backgrounds (`PdfLetterheadCompositor`), and a header-less table becomes the DIN 5008 head block (recipient address left, information block right), tagged at render time by `letter-layout-tables.ts` because the editor schema would drop a stored marker. `continuationPageHtml` starts on a new page (used by the letterhead preview).
- DOCX conversion maps the sanitized HTML to editable Word content. With a letterhead, the backgrounds are rasterized into first-page and continuation headers behind the text and the section uses the larger margin of both page types per edge; if rasterizing fails, the document is exported without background.
- Bundled web fonts are embedded into the PDF for the font families Chromium does not ship.
- `GET /document-defaults` returns the defaults for any org member (nulls when unset); `PATCH /document-defaults` (admins) preserves omitted fields and clears a field sent as null; a patch without fields returns the current defaults.
- Unexpected export failures become `DOCUMENT_UNEXPECTED` (500).
