# Embedded applications

One React/Vite project produces independent Outlook, Excel, and Word builds.
`src/apps/<name>/index.tsx` defines each app with `defineApp`: it chooses its
authentication factory, translations, context adapters, and signed-in UI.
Vite selects exactly one app at build time through `@selected-app`.

`bootstrap/` owns the host-independent mount/dispose lifecycle. `mountApp`
receives an app definition and a container, returns `ready` and an idempotent
`dispose`, and aborts initialization, unmounts React and releases runtime
resources. One app may be mounted per JavaScript realm because generated
requests use one transport. An initializer being disposed retains that lease
until its promise settles. Disposal preserves stored sign-in credentials and
does not cancel server runs or sign the user out.

`shared/office/` owns Office readiness and host checks, bearer sessions, dialog
sign-in, language synchronization, and shared Office HTML documents. Office
startup waits for the host, then calls the same `mountApp` used by any future
host. Mail events and their classic script belong only to Outlook. Source HTML
has descriptive names; build outputs preserve installed manifest URLs
`taskpane.html`, `dialog.html`, and Outlook's `events.html`.

`conversation/` owns embedded conversation, history, composer, and tool UI.
It uses the embedded generated client in `shared/api`, presentational blocks
from `@ayunis/ui`, and the headless protocol/lifecycle from `@ayunis/run-client`.
Web owns its own screens. Web feeds, favorites and knowledge/MCP attachment
operations are excluded from this client. Each app owns its greeting and
starter copy. `ui/pane-frame.tsx` supplies the common pane layout.

App-local tools keep Office.js context lifetimes and proposal confirmation,
review, stale-snapshot checks, and apply behavior inside the appropriate app.
Word code is ported from the existing Word PR chain; its backend flag remains
off by default. Website loading and customer-defined tools are deferred.

Run `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm lint`, and
`pnpm deps:check` from this project. Build target selection and HTML/output
paths are in `vite.config.ts`.

Generic HTTP transport construction and signed uploads use `@ayunis/api-transport`; this project owns its configured transport and generated endpoints. Conversation React adapters delegate tool eligibility, coordination, reconciliation and reattachment policy to `@ayunis/run-client`. Markdown/token parsing, progress visuals, history rows and prompt-edit presentation use `@ayunis/ui/blocks/*`; app labels, data and callbacks stay local.
