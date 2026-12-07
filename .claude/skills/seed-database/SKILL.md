---
name: seed-database
description: Seed the local development database with fixture data (org, user, models, subscription). Use when you need test data or login credentials.
---

# Seed Database

Populate the local dev database with minimal fixture data for development and testing.

## Commands

Run from `ayunis-core-backend/`:

| Command | Description |
| --- | --- |
| `pnpm run seed:minimal:ts` | Upsert fixture data (idempotent — skips existing rows) |
| `pnpm run seed:clean:ts` | Truncate all tables first, then seed |

The `:ts` variants run from source; the non-`:ts` variants run from `dist/` (requires a build).

## What Gets Seeded

Defined in `src/db/fixtures/minimal.fixture.ts`:

| Entity | Key values |
| --- | --- |
| **Orgs** | `Demo Org`, `Usage Org`, `Anonymous Org`, `Team Override Org` — see Logins |
| **Language models** | Sonnet 4.6 (Bedrock), Sonnet 4.5 (Anthropic), GPT-5.4 (Azure), GPT-4o (OpenAI), Mistral Large, Gemini 2.5 Pro |
| **Embedding model** | `mistral-embed` (Mistral) — 1024 dimensions |
| **Image-generation model** | `gpt-image-1` (Azure) |
| **Permitted models** | Demo and Usage Org: every model, Sonnet 4.6 as default. Anonymous and Team Override Org: their own sets (`src/db/fixtures/model-access.fixture.ts`) |

## Logins

Every seeded user's password is `admin`.

| Login | Org | Use it for |
| --- | --- | --- |
| `admin@demo.local` | Demo Org | Default login. Admin + Super Admin; every seeded model permitted |
| `admin@usage.local` | Usage Org | Usage-based billing, credit limits, academy. Members `anna@`, `ben@`, `carla@`, `dan@usage.local` |
| `admin@anonymous.local` | Anonymous Org | Every language-model grant is anonymous-only (Sonnet 4.6 as org default, Gemini 2.5 Pro, Mistral Large). `GET /models/modes` resolves Auto and Max only with anonymous mode on |
| `admin@teams.local` | Team Override Org | Team model overrides. The org grants Sonnet 4.6 (default), Sonnet 4.5 and GPT-5.4; team `Datenschutz` overrides them with Mistral Large and Gemini 2.5 Pro |
| `tina@teams.local` | Team Override Org | Member of `Datenschutz`: sees only the team's models |
| `olaf@teams.local` | Team Override Org | Member of `Verwaltung` (no override): sees the org's models, like the admin |

The org admins of Usage, Anonymous and Team Override Org are not super admins.

## Model Modes

The Auto list holds Sonnet 4.6 (Bedrock), the Max list Gemini 2.5 Pro (tier `high`). The lists are platform-wide, so every org that permits these models can use the modes. They are seeded only while a mode has no entries; a re-run leaves lists changed through the super-admin UI alone.

## Prerequisites

The database must be running. Check with:

```bash
./dev status
```

If infrastructure isn't up, see the `dev-environment` skill.
