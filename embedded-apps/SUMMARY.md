# Embedded applications

One React/Vite project produces independent Outlook, Excel, and Word builds.
`src/apps/<name>/index.tsx` defines each app with `defineApp`: it chooses its
authentication factory, translations, context adapters, and signed-in UI.
Vite selects exactly one app at build time through `@selected-app`.

## Layout

`src/` follows the Web frontend's Feature-Sliced layers. A layer imports only
from the layers below it, and `pnpm deps:check` enforces that.

```text
embedded-apps/
├── src/
│   ├── apps/                      # top layer: what differs per build
│   │   ├── main.tsx               # pane entry: waits for Office, mounts @selected-app
│   │   ├── dialog.ts              # sign-in dialog entry
│   │   ├── office-pane.html       # built as taskpane.html
│   │   ├── sign-in-dialog.html    # built as dialog.html
│   │   ├── outlook/               # index.tsx, office.ts, i18n.ts, locales/, public/, ui/, events
│   │   ├── excel/                 # index.tsx, office.ts, i18n.ts, locales/, public/, ui/
│   │   └── word/                  # index.tsx, office.ts, i18n.ts, locales/, public/, ui/
│   ├── bootstrap/
│   │   ├── define-app.ts
│   │   ├── mount-app.tsx
│   │   └── compact-chat/          # switches between the three pages; owns session and drafts
│   ├── pages/
│   │   ├── new-chat/
│   │   ├── chat/
│   │   └── history/
│   ├── layouts/
│   │   └── default-layout/        # index.ts exports DefaultLayout
│   ├── widgets/
│   │   ├── chat-composer/
│   │   ├── chat-header/
│   │   ├── chat-history/
│   │   ├── chat-messages/
│   │   └── chat-timeline/
│   ├── features/
│   │   ├── chat-ask-user/
│   │   ├── chat-attachments/
│   │   ├── chat-citations/
│   │   ├── chat-model-presentation/
│   │   ├── chat-pii-reveal/
│   │   ├── chat-read-aloud/
│   │   ├── chat-thread-actions/
│   │   ├── chat-voice/
│   │   ├── chat-workspaces/
│   │   ├── office-sign-in/        # sign-in state machine and signed-out shell
│   │   ├── outlook-mail/          # api/, lib/, model/, tools/, ui/
│   │   ├── excel-workbook/        # api/, host/, lib/, model/, shared/, tools/
│   │   └── word-document/         # context/, host/, tools/
│   └── shared/
│       ├── api/                   # embedded API client and transport
│       ├── office/                # Office.js readiness, dialog handoff, sessions
│       ├── config/                # chat configuration contracts
│       ├── i18n/                  # shared namespaces and locales/
│       ├── lib/                   # run lifecycle, client tools, markdown parsing
│       ├── model/
│       ├── ui/
│       └── testing/               # API fakes for tests
├── package.json
└── vite.config.ts
```

Slice names match the Web frontend's (`features/chat-attachments`,
`widgets/chat-timeline`, …) so the two copies can be compared file by file.
`outlook-mail`, `excel-workbook` and `word-document` may be imported only by
their own `apps/<name>`, so one build never bundles another host's code. A
feature does not import another feature.

`bootstrap/` owns the host-independent mount/dispose lifecycle. `mountApp`
receives an app definition and a container, returns `ready` and an idempotent
`dispose`, and aborts initialization, unmounts React and releases runtime
resources. One app may be mounted per JavaScript realm because generated
requests use one transport. An initializer being disposed retains that lease
until its promise settles. Disposal preserves stored sign-in credentials and
does not cancel server runs or sign the user out.

`shared/office/` owns Office readiness and host checks, bearer sessions, the
dialog handoff, and language synchronization; `features/office-sign-in` owns
the sign-in state machine and shell. Office startup (`apps/main.tsx`) waits
for the host, then calls the same `mountApp` used by any future host. Mail
events and their classic script belong only to Outlook. Source HTML has
descriptive names; build outputs preserve installed manifest URLs
`taskpane.html`, `dialog.html`, and Outlook's `events.html`.

The pages, widgets and `chat-*` features own embedded conversation, history,
composer, and tool UI. They use the embedded generated client in `shared/api`,
presentational blocks from `@ayunis/ui`, and the headless protocol/lifecycle
from `@ayunis/run-client`. Web owns its own screens. Web feeds, favorites and
knowledge/MCP attachment operations are excluded from this client. Each app
owns its greeting and starter copy. `layouts/default-layout` supplies the
common pane layout.

App-local tools keep Office.js context lifetimes and proposal confirmation,
review, stale-snapshot checks, and apply behavior inside the appropriate app.
Word code is ported from the existing Word PR chain; its backend flag remains
off by default. Website loading and customer-defined tools are deferred.

Run `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm lint`, and
`pnpm deps:check` from this project. Build target selection and HTML/output
paths are in `vite.config.ts`.

Generic HTTP transport construction uses `@ayunis/api-transport` and signed uploads use `@ayunis/source-upload`; this project owns its configured transport and generated endpoints. Conversation React adapters delegate tool eligibility, coordination, reconciliation and reattachment policy to `@ayunis/run-client`. Markdown/token parsing, progress visuals, history rows and prompt-edit presentation use `@ayunis/ui/blocks/*`; app labels, data and callbacks stay local.
