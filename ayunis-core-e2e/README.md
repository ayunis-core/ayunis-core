# ayunis-core-e2e

End-to-end tests for Ayunis Core, using [Playwright](https://playwright.dev).
Tests drive the real frontend against a locally-running `./dev` stack in
**e2e mode**: all LLM providers are replaced by deterministic mocks
(`MOCK_INFERENCE=true`), so no API keys are needed and chat responses are
assertable (`{provider}::{model}`).

See [PLAN.md](./PLAN.md) for the architecture and roadmap.

## Prerequisites

A running e2e-mode stack with the global seed (models, platform config).
From the repo root:

```bash
./dev up --slot 2 --e2e                    # frontend → http://localhost:3021
(cd ayunis-core-backend && pnpm seed)
```

## Install

```bash
pnpm install                  # from the repo root (installs this workspace)
pnpm --filter ayunis-core-e2e install:browsers   # one-time Chromium download
```

## Run

```bash
pnpm --filter ayunis-core-e2e test          # headless
pnpm --filter ayunis-core-e2e test:ui       # interactive UI mode
pnpm --filter ayunis-core-e2e test:headed   # headed browser
pnpm --filter ayunis-core-e2e report        # open last HTML report
pnpm --filter ayunis-core-e2e lint          # selector/flake policy
pnpm --filter ayunis-core-e2e typecheck
pnpm --filter ayunis-core-e2e openapi:generate # regenerate typed API client
pnpm --filter ayunis-core-e2e pr-media:capture # temporary PR media scenes
```

## Configuration

Copy `.env.example` to `.env` (or export the vars) to override defaults:

| Variable       | Default                 | Purpose                                        |
| -------------- | ----------------------- | ---------------------------------------------- |
| `E2E_BASE_URL` | `http://localhost:3021` | Frontend URL (slot 2). Slot N → `3001 + N×10`. |
| `E2E_API_URL`  | derived from slot       | Backend URL (`3000 + N×10`).                   |
| `E2E_MAIL_URL` | derived from slot       | Mailcatcher web/JSON API (`1080 + N×10`).      |

### Local SSO broker

The SSO account-linking spec hosts a signed OIDC broker at
`http://localhost:4422`. Before starting the dedicated test stack, merge these
test-only values into `ayunis-core-backend/.env.local` (preserve any existing
settings):

```dotenv
SSO_OIDC_ISSUER=http://localhost:4422
SSO_OIDC_CLIENT_ID=sso-link-e2e
SSO_OIDC_CLIENT_SECRET=local-test-secret
SSO_OIDC_CALLBACK_URL=http://localhost:3000/api/auth/sso/oidc/callback
SSO_LOGIN_TRANSACTION_ENCRYPTION_KEY=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef
```

Use the slot-zero callback above: `./dev` applies `DEV_PORT_OFFSET`, so slot 2
uses port 3020. Start the stack with `./dev up --slot 2 --e2e`, then run
`pnpm --filter ayunis-core-e2e test --grep 'SSO account linking' --workers=1`.
If the test backend is already running, restart that stack after changing its
environment. Do not use this configuration with a real broker or production
data. Only one broker spec can bind port 4422 at a time. CI supplies the same
settings automatically; the spec closes its broker after the test.

### E2E MCP server

Chat journeys with MCP tools use a loopback MCP server that the Playwright run
hosts itself (`src/servers/echo-mcp.server.ts`, built on the official MCP SDK).
Every test that uses the `echoMcpServer` fixture gets its own server on a free
`127.0.0.1` port, so it needs no setup, network access or secrets, locally or
in CI. The backend reaches it because both `./dev` and CI run the backend on
the Playwright host. Its one tool, `echo`, answers `echo::<text>` and records
the text of every call in `echoMcpServer.calls`, so a test can tell whether the
tool ran.

`createEchoMcpIntegration` and `createThreadWithMcpIntegration`
(`src/factories/mcp-integration.factory.ts`) register the server as a custom
integration of the worker org and attach it to a new chat. A message
`E2E call MCP echo: <text>` (build it with `MCP_ECHO_PROMPT`) makes the mock
model call the tool with `<text>`, then answer `mcp-tool-result::<result text>`
once the result is in the chat. The chat asks to confirm the call first:
`src/flows/tool-confirmation.flow.ts` confirms or rejects its card.

### Environment runner container

The remote environment specs (`tests/chat/remote-environment-tools.spec.ts`)
start a real environment runner per test with Docker
(`src/clients/environment-runner-container.client.ts`): it connects to the
backend through `host.docker.internal` with a setup token created through the
admin API, with `fixtures/remote-environment` mounted read-only as its working
directory. Build the image once before running them; CI builds it in the
`environment-runner-image` job.

```sh
docker build -f apps/environment-runner/Dockerfile --target runtime -t environment-runner:e2e .
```

`E2E_ENVIRONMENT_RUNNER_IMAGE` names another image.
`E2E_ENVIRONMENT_RUNNER_NETWORK=host` (set in CI) runs the runners in the
host's network instead of the default bridge. The masking spec needs the
anonymisation service (`./dev up --e2e --with-anonymisation`,
`E2E_WITH_ANONYMISATION=true`), like `tests/chat/pii-unmask.spec.ts`.

## Architecture

- **Worker-scoped orgs** — each Playwright worker registers its own org via
  `src/factories/org.factory.ts`: admin user, email confirmation through
  Mailcatcher, a permitted default language model, welcome video dismissed.
  Workers never share mutable data, so tests run fully parallel.
- **API-first auth** — pages start authenticated via storageState captured
  from API login; the login *form* is covered once in `tests/auth/`.
- **`api` fixture** — an authenticated `APIRequestContext` for setup and
  side-effect assertions.
- **Page-error guard** — any uncaught client error fails the test
  (opt out per test: `test.use({ allowPageErrors: true })`).
- **Generated API client** — `src/clients/generated/` is Orval-generated from
  the frontend's checked-in OpenAPI schema. Do not edit it manually; run
  `pnpm --filter ayunis-core-e2e openapi:generate`.
- **Clients/factories/flows split** — raw endpoint calls belong behind
  `src/clients/api/`, data composition in `src/factories/`, and reusable UI
  journeys in `src/flows/`.
- **Mail client** — `src/clients/mailcatcher.client.ts` reads Mailcatcher's JSON
  API to await emails and extract tokens (confirm/invite/reset links).

## Source layout

```text
src/
  fixtures/       Playwright fixture composition only
  clients/
    generated/    Orval-generated backend API client, do not edit
    api/          Semantic test-facing wrappers around generated endpoints
    *.client.ts   External clients/adapters, e.g. Mailcatcher + Playwright mutator
  factories/      Test data creation composed from clients
  flows/          Reusable browser journeys and page interactions
  assertions/     Shared assertion helpers when repetition appears
tests/            Product journeys grouped by domain
pr-media/         Temporary PR media capture infrastructure; scenes live on pr-media/pr-<n>
```

## Conventions

- Import `test`/`expect` from `src/fixtures/test`, never from
  `@playwright/test` directly (except inside fixtures).
- **Selectors: `getByTestId` / `getByRole` only.** The UI defaults to German
  and text can be rewritten by Chrome auto-translate — text selectors are
  banned by ESLint. Add a `data-testid` to the frontend when a stable hook is
  missing (same PR as the feature; naming: `<feature>-<element>`, kebab-case).
- No `waitForTimeout`, no `force: true` — both are ESLint errors. Wait on
  conditions (locators, `expect.poll`) instead.
- Tests that exercise login opt out of the shared session with
  `test.use({ storageState: { cookies: [], origins: [] } })`.

## CI

`.github/workflows/e2e-tests.yml` is named **App Integration** in GitHub and
runs on PRs touching backend, frontend, packages, or this package. Backend and
frontend build jobs run first and upload short-lived `dist` artifacts; the e2e job downloads those artifacts
instead of rebuilding them. It mirrors production serving: the built backend
serves the built SPA from `dist/frontend` (same origin), with
Postgres/Redis/MinIO/Mailcatcher as service containers and
`MOCK_INFERENCE=true`. `E2E_BASE_URL`/`E2E_API_URL` both point at the backend
(port 3000).

The suite runs on two shards (`Browser e2e (1/2)`, `Browser e2e (2/2)`), each
with the full stack and `playwright test --shard=i/2`. Each shard uploads a
blob report; `Merge Playwright reports` combines them into one
`playwright-report` artifact (traces and screenshots included). Each failed
shard uploads `backend-log-shard-<i>`. The `Browser e2e` job passes only when
every shard passed.

Temporary screenshots/GIFs are opt-in per PR. Add `.pr-media/scenes.ts` to the
disposable `pr-media/pr-<n>` branch with
`scripts/update-scenes.sh --pr <n> <scenes.ts>`; CI fetches that scene
file, captures exactly those scenes, publishes the media back to
`pr-media/pr-<n>`, and deletes the branch/comment when the PR closes. No PR
media scenes are committed to product branches. Scene and demo names must be
kebab-case so generated filenames are safe and deterministic.
