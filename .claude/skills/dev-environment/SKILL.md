---
name: dev-environment
description: Start, stop, and manage the local dev stack (Docker infra, backend, frontend). Works in any directory — worktree or main repo. Also use when the user asks for a link or URL to test or see a change.
---

# Dev Environment

## Starting the Stack

The `./dev` script manages the local development stack. It works from any checkout — worktree or main repo.

By default, `./dev up` omits the slow anonymisation service. Use this for routine backend, frontend, migration, and QA work:

```bash
# Requires a slot number on first run
./dev up --slot 2

# Subsequent runs remember the slot
./dev up
```

Before starting the stack, decide whether the task actually exercises anonymisation. Only include the service when the task tests or changes anonymisation behavior:

```bash
./dev up --slot 2 --with-anonymisation
```

### What `./dev up` does

1. Starts Docker infrastructure (postgres, minio, mailcatcher, code-execution, redis, gotenberg, plus anonymize only when `--with-anonymisation` is set)
2. Generates `.env.dev` with localhost connection config for the slot
3. Runs database migrations
4. Starts the backend natively (`nest start --watch`)
5. Starts the frontend natively (`vite`)
6. Waits for the backend health check, prints port summary, returns

## Giving the User a URL to Test

"Send me a link to test it", "what's the URL?", and "show me the marketplace"
all mean a **localhost URL on the user's machine**, served from the worktree
that holds the change. They do not mean the PR preview deployment
(`pr-<n>.preview.ayunis.de`), a description of the UI, or a screenshot. Do not
add the `preview` label or wait for a preview deploy to answer this.

1. Start or reuse the stack for that worktree (`./dev up`). Check that the
   frontend port is served from this worktree, not another one (see
   "Cross-worktree slot squat" below).
2. Make the change reachable: set any feature flag it needs in
   `ayunis-core-backend/.env.local`, and seed data (`seed-database`) so the new
   state actually shows.
3. Reply with clickable `http://localhost:<port>/...` links that go straight to
   the changed page, the login, and how to reach the state under test.
4. Leave the stack running until the user says to shut it down. Then run
   `./dev down` and remove the task's `.env.local` entries.

The rule is the same in a repo without `./dev`, such as the marketplace: serve
the branch locally and give the localhost URL.

## Local Backend Environment Overrides

Put personal or task-specific backend settings in
`ayunis-core-backend/.env.local`. This is the generic local override mechanism
for feature flags, temporary API keys, service endpoints, and any other backend
environment variable:

```dotenv
FEATURE_<NAME>_ENABLED=true
```

The file is gitignored, is not rewritten by `./dev`, and has the highest
precedence: `.env.local` overrides Infisical or other injected process values,
the generated `.env.dev`, and `.env`.

Do not prefix `./dev up` with an environment variable; the detached backend does
not reliably inherit the invoking shell's environment. Do not edit `.env.dev`,
because `./dev up` regenerates it, and do not change a source-code default for a
local configuration need.

The backend reads environment configuration at process startup. Restart after
adding, changing, or removing an override:

```bash
./dev down
./dev up
```

Remove task-specific entries from `.env.local` when they are no longer needed.

## Port Reference

Ports are offset by `slot × 10`:

| Service  | Formula       | Slot 2 | Slot 3 | Slot 4 |
| -------- | ------------- | ------ | ------ | ------ |
| Backend  | 3000 + offset | 3020   | 3030   | 3040   |
| Frontend | 3001 + offset | 3021   | 3031   | 3041   |
| Postgres | 5432 + offset | 5452   | 5462   | 5472   |
| MinIO    | 9000 + offset | 9020   | 9030   | 9040   |

**Avoid slots 0 and 1** — their ports (5432, 3000, etc.) often conflict with existing services on the host.

## Checking Status and Logs

```bash
./dev status                      # Overview of all services
./dev logs backend                # Backend logs (last 80 lines)
./dev logs frontend               # Frontend logs
./dev logs infra                  # Docker infrastructure logs
./dev logs --tail 200 backend     # More lines
```

## Querying the Slot's Postgres and Redis

Use the slot's containers (`ayunis-dev-<SLOT>-<service>-1`) instead of guessing
the connection details:

```bash
# Postgres: user postgres, database ayunis (not ayunis-core)
docker exec -i ayunis-dev-<SLOT>-postgres-1 psql -U postgres -d ayunis -Atc 'select …'

# Redis runs with requirepass; read the password inside the container
docker exec ayunis-dev-<SLOT>-redis-1 \
  sh -c 'redis-cli --no-auth-warning -a "$REDIS_PASSWORD" <command>'
```

A bare `redis-cli` fails with `NOAUTH`. Don't grep `REDIS_PASSWORD` out of the
env files: `.env` can hold a different value than the one `./dev` set up for
the slot, which gives `WRONGPASS`. The container's own environment always
matches.

## Restarting

The backend runs `nest start --watch` — it auto-reloads on code changes. If it crashes:

```bash
./dev logs backend    # Check what went wrong
./dev down
./dev up              # Slot is remembered; add --with-anonymisation only if needed
```

## Stopping

```bash
./dev down
```

## Extra processes outside `./dev`

Some checks need a process that `./dev` doesn't manage, such as a second backend
with a feature flag off, or a replica for a concurrency test. `./dev down` won't
stop it, and killing processes is forbidden. Its own exit is the only way it
will stop, so start it in a way that makes it end by itself:

```bash
# From ayunis-core-backend/: one process, bounded lifetime, log to a file
(timeout -k 30 600 env PORT=<spare-port> FEATURE_<NAME>_ENABLED=false \
  node dist/src/main > /tmp/<task>/backend-extra.log 2>&1 &)
```

- Wrap it in `timeout -k 30 <seconds>`, sized to the check plus some margin.
  Always pass `-k`. Plain `timeout` only sends SIGTERM and then waits for the
  child. A NestJS backend whose Redis or Postgres has gone away can hang in
  shutdown and never exit, so `timeout` waits forever too. `-k 30` sends
  SIGKILL 30 seconds after the SIGTERM. Backends started with plain
  `timeout 1500` / `timeout 2700` have survived their deadline by 26 minutes
  and by six days.
- Run the built artifact (`pnpm run build`, then `node dist/src/main`), not
  `pnpm run start:dev`. `timeout` signals only its direct child, and the
  `pnpm → nest → node` watcher tree survives that.
- Never start it with bare `nohup … &` or `disown`. CI's flag-off step does
  this because the runner is discarded afterwards. On the host, nothing but a
  forbidden `kill` can end such a process.
- Before reporting done, check that the port is free
  (`lsof -nP -iTCP:<port> -sTCP:LISTEN` prints nothing) **and** that the
  process is gone. A hung backend can release its port and keep running. The
  `timeout` wrapper lives as long as its child and carries `PORT=<spare-port>`
  in its command line, so `pgrep -fl '[P]ORT=<spare-port>'` must print nothing.
  The brackets stop the pattern from matching your own shell's command line. If either check finds
  something, report its PID and port to the user. Do not kill it.

## Troubleshooting

If `./dev up` fails, check logs:

```bash
./dev logs backend
./dev logs infra
```

### Migration fails with `42P07 duplicate-table` — stale Postgres volume

Slots reuse their Postgres data volume across branches. If a previous branch
on this slot already ran a migration that creates the same table as the
current branch's pending migration, `./dev up` fails with:

```text
error: relation "<table>" already exists (PostgreSQL 42P07)
```

The volume is stale — it has the table but no record of the migration that
created it. Resolving it means wiping the slot's Postgres volume so `./dev up`
replays migrations from scratch.

**Do not run this yourself.** Wiping a volume requires a destructive Docker
flag (`docker compose down -v`), which is on the Forbidden Actions list in
`CLAUDE.md` — volumes hold database data that cannot be restored. Instead,
surface the situation to the user and let them decide. Tell them the slot's
Postgres volume is stale and that recovering it requires:

```bash
# Run by the user — destroys the slot's Postgres data
docker compose -p ayunis-dev-<SLOT> down -v
./dev up --slot <SLOT>
```

Slots are per-developer scratch state (not shared), so this is normally safe —
but it is the user's call, not the agent's.

### Cross-worktree slot squat — frontend OR backend

When two worktrees both think they own the same slot (e.g. both ran
`./dev up --slot 2` at different times), one of the slot's ports can end up held
by a process from worktree A while you `./dev up` in worktree B. Two flavors:

**Frontend squat** — `vite`/`node` from worktree A holds `3021`/`3031`/...
`./dev up` sees the port bound, **silently skips frontend startup**, and the
backend comes up fresh against your branch's code while the frontend serves
worktree A's old code. `./dev status` looks healthy.

**Backend squat** — `nest`/`node` from worktree A holds `3020`/`3030`/`3040`/...
The `./dev up` in worktree B either skips backend startup or fails a health
check. More insidiously, any tool that hits the backend port from worktree B
(e.g. `pnpm run openapi:update`, which fetches `http://localhost:<port>/api/docs-json`)
will silently pull from worktree A's server — regenerating a **stale OpenAPI
client that's missing endpoints you just added in worktree B**.

Diagnose (same recipe, use the port relevant to the symptom):

```bash
# Frontend port: 3021 = slot 2, 3031 = slot 3, 3041 = slot 4
# Backend port:  3020 = slot 2, 3030 = slot 3, 3040 = slot 4
lsof -nP -iTCP:3040 -sTCP:LISTEN

# Inspect that process's cwd — if it points to a different worktree, that's the squatter
lsof -p <PID> | grep cwd
```

Before regenerating any code from a running dev server (OpenAPI schema, GraphQL
codegen, etc.), verify the process serving the port is rooted in the current
worktree — not another slot's stale backend.

Fix: the squatter must be stopped before `./dev up --slot <SLOT>` succeeds
and before any codegen-from-running-server is trustworthy. **Do not kill it
yourself** — killing processes is on the Forbidden Actions list in `CLAUDE.md`.
Report the offending PID and its worktree cwd to the user and let them stop
it. If you want to keep both worktrees running, give them different slots
instead.

### Orphaned processes from a trashed worktree

When a git worktree is removed via `git worktree remove` — or moved to
`.git/wt/trash/…` — while its `./dev` stack is still running, the native
`nest`/`vite`/`esbuild` children **survive the worktree deletion** and keep
holding the slot's ports. Next `./dev up --slot <SLOT>` from any worktree fails
because those ports are still bound.

The distinguishing signal from a live cross-worktree squat is the cwd: an
orphaned process's `lsof -p <PID> | grep cwd` resolves to a path under
`.git/wt/trash/…` (or is deleted entirely and shows up as `cwd (deleted)`),
not a real live worktree.

Prevent: **always `./dev down` in a worktree before trashing/removing it.**
The `worktree` skill's cleanup section names this too — respect it.

Recover: because the parent worktree is already gone, there's no ambiguity
about whether the process is still owned — it isn't. Report the orphan PIDs
plus the trashed cwd to the user and ask permission to `kill <PID>` them. Once
approved, `./dev up --slot <SLOT>` from your current worktree comes up clean.
`docker compose down` alone does **not** clean these up — they're native
processes, not containers.
