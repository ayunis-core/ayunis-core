# Anonymization Settings Module

## Purpose

Owns the whitelists that exempt detected PII from anonymization before text reaches the language model. Two scopes exist: the **org whitelist** (one optional regex rule per PII category, maintained by org admins) and the **global whitelist** (plain words maintained by super admins, applied in every organization on top of the org's own rules — AYC-446). Matching itself lives in `src/common/anonymization` (`whitelist-filter.ts`); this module stores the rules and provides them to the pipeline.

## Domain Concepts

- **AnonymizationWhitelistEntry** — Org-level rule: one PII category, optionally restricted to values fully matching a regex (`pattern === null` exempts the whole category). At most one entry per (org, category).
- **GlobalAnonymizationWhitelistWord** — Platform-wide plain word for one category. Matching is case-insensitive against the whole detected value; the original casing is kept for display. Its `key` (trimmed, lowercase) identifies it within a category and is stored as `wordLowercase`, whose unique index decides concurrent adds. `distinctWords` drops empty and repeated words from a submitted batch.
- **valid-whitelist** — `assertValidWhitelist` decides whether an org may save a set of rules: at most one per category, and every pattern passes `validatePattern`.
- **org-whitelist** — `orgWhitelist` decides what is exempt in an org: its own rules plus the global words. Used for org-level and thread text.
- **validate-pattern** — Save-time guard for org regexes: max length, must compile, must pass `safe-regex2` (ReDoS).
- **whitelist-exception** — Guard for an exception proposed in the chat (AYC-1859). The exception is one word, appended to the category's rule as an escaped literal alternative (`previous|word`), so it adds exactly that value and nothing else; no pattern is accepted from the model. It is rejected when the category is already exempt as a whole, the current rule already exempts the word, or the resulting rule fails `validatePattern` (e.g. too long).

## Architecture

```text
anonymization-settings/
├── domain/
│   ├── anonymization-settings.errors.ts  # error codes and the errors the domain throws
│   ├── anonymization-whitelist-entry.entity.ts
│   ├── distinct-words.ts
│   ├── global-anonymization-whitelist-word.entity.ts
│   ├── global-word-whitelist-entry.ts
│   ├── org-whitelist.ts
│   ├── valid-whitelist.ts
│   ├── validate-pattern.ts
│   └── whitelist-exception.ts
├── application/
│   ├── anonymization-settings.errors.ts
│   ├── ports/
│   │   ├── anonymization-whitelist.repository.port.ts
│   │   └── global-anonymization-whitelist.repository.port.ts
│   └── use-cases/
│       ├── get-pii-whitelist/            # org entries for one org
│       ├── update-pii-whitelist/         # full replacement of an org's entries
│       ├── validate-pii-whitelist-exception/  # checks a chat-proposed exception; saves nothing
│       ├── get-global-pii-whitelist/     # all global words (exported for consumers outside the module)
│       ├── add-global-pii-whitelist-words/   # bulk add: skip words already whitelisted, record author
│       ├── delete-global-pii-whitelist-word/
│       └── anonymize-text-for-org/       # whitelist → common AnonymizeTextUseCase
├── infrastructure/
│   └── persistence/postgres/
│       ├── schema/                       # anonymization_whitelist_entries, global_anonymization_whitelist_words
│       ├── mappers/
│       ├── anonymization-whitelist.repository.ts
│       └── global-anonymization-whitelist.repository.ts
├── presenters/
│   └── http/                             # org admin endpoints (@Roles(ADMIN), org-scoped via @CurrentUser)
│                                         # + super-admin CRUD (@SystemRoles(SUPER_ADMIN), /super-admin/anonymization-whitelist)
└── anonymization-settings.module.ts
```

## Key Flows

- **Applying exceptions** — Detection runs in the `ayunis-core-anonymize` service; the common `AnonymizeTextUseCase` drops detections the whitelist exempts (union semantics: a detection is exempt when any entry of its category matches). Global words become literal, regex-escaped patterns via `domain/global-word-whitelist-entry.ts`. There is no caching — every anonymization call reads the DB, so whitelist changes take effect immediately.
- **Org settings screen** — `GET/PUT /anonymization-settings/pii-whitelist` back the org admin page (`/admin-settings/anonymization`).
- **Global list management** — `GET/POST/DELETE /super-admin/anonymization-whitelist` back the super-admin screen; each word records who added it and when (`createdByUserId`, SET NULL on user deletion). `POST` takes a batch of words (the UI splits a comma-separated input) and inserts them with `ON CONFLICT DO NOTHING`, so words already on the list come back as `duplicates` instead of failing the request.

## Consumers

- `thread-pii-masks` — `AnonymizeTextForThreadUseCase` (the main chat path) injects `GetPiiWhitelistUseCase` and `GetGlobalPiiWhitelistUseCase` and merges both lists with `orgWhitelist`.
- `runs` — uses `AnonymizeTextForOrgUseCase` for thread title generation.
- `tools` — the `add_anonymization_exception` handler validates proposals with `ValidatePiiWhitelistExceptionUseCase`; the chat card then saves through the org endpoint.
