# Ayunis Core Deployment Guide

This guide covers deploying Ayunis Core to production and managing configuration updates.

## Table of Contents

1. [Initial Deployment](#initial-deployment)
2. [Upgrade Notes](#upgrade-notes)
3. [Environment Configuration](#environment-configuration)
4. [Database Migrations](#database-migrations)
5. [MCP Integration Setup](#mcp-integration-setup)
6. [Outlook Add-in](#outlook-add-in)
7. [Remote Environments](#remote-environments)
8. [Configuration Updates](#configuration-updates)
9. [Troubleshooting](#troubleshooting)

## Initial Deployment

> **Published images:** every push to main and every release tag publishes the
> four Core images (`app`, `code-execution`, `anonymize`, `python-sandbox`) to
> `ghcr.io/ayunis-core/*` (`.github/workflows/build-images.yml`). To run a
> release from the registry instead of building on the host, use the
> `compose.release.yml` overlay:
> `CORE_TAG=vX.Y.Z docker compose -f docker-compose.yml -f compose.release.yml up -d --no-build`.
> The packages are public, so no registry login is needed to pull them, and
> each tag is a multi-arch manifest list (`linux/amd64` + `linux/arm64`), so a
> host pulls whichever matches it.
>
> **All deployed environments run this way** (AYC-589) — none of them build on
> the host any more. Staging pulls `sha-<short-commit>` once `build-images.yml`
> finishes for that commit, using this repo's `scripts/deploy-core-images.sh`;
> roll it back by running the command above with an older `CORE_TAG` on the
> host. Internal and production pull `vX.Y.Z` and are deployed from the
> `ayunis-core/ayunis-infra` repo (a release pings it, Renovate bumps the image
> tag there, and the bump's merge deploys); roll those back by reverting the
> bump in ayunis-infra. The steps below still describe a from-source
> deployment, which is the path for self-hosters building their own images.

Staging's deployment script pulls every required image before changing the
running stack, then lets Compose recreate only services whose image or
configuration changed. This keeps unchanged dependencies running and retains
Redis-backed queue state. The application, code-execution, and anonymization
services still have a brief interruption while their single containers are
replaced, so active requests, executions, or analyses may be interrupted. This
is not a zero-downtime rollout. Changes that retire services, modify project
networks, or require every dependency to be recreated must use an explicitly
planned maintenance deployment rather than the routine selective replacement
path. Changing a dependency's image or configuration is also a maintenance
operation: restart its dependent services so they reconnect to the replacement
instead of relying on client-specific connection recovery.

### Preview deployments

Adding the `preview` label to a pull request deploys its head commit to
`https://pr-<number>.preview.ayunis.de`. For a stack, label the top PR: its
head contains every layer below it. `build-images.yml` publishes
`sha-<head commit>` images for labelled PRs, and the preview controller on
hetzner-08 (ayunis-infra, `servers/hetzner-08/preview-controller`) runs them
with `compose.preview.yml` on top of the release overlay, one Compose project
per PR with its own database and object storage, seeded with the minimal seed.

The controller compares the open PRs labelled `preview` with what runs, every
minute: a new head commit redeploys the preview, and merging or closing the PR
or removing the label deletes it with its data. Its progress and URL show up
as the `preview` commit status on the PR.

### Update page during the app restart

While the `app` container restarts (about 13–18s on staging), the reverse proxy
has no upstream for both the frontend and the API. Open tabs retry their API
reads, but a page load or refresh in that window gets the proxy's bare 502.
`nginx-loader.html` in the repository root replaces that with a self-contained
page that reloads the same URL every 5 seconds until the app is back.

- **Internal and production** run Caddy, configured in ayunis-infra
  (`servers/<server>/edge/`). Their Caddyfile holds requests for up to 30s
  while the app restarts (`lb_try_duration`) and serves a copy of this page via
  `handle_errors` after that. Keep that copy in sync when this file changes.
- **Staging and self-hosted nginx** use the setup below. The deploy keeps the
  host checkout on the deployed commit, so nginx can serve the file from it
  directly.

Add this once per nginx host, at `server` level (outside the `location`
blocks) in the block that proxies to the app:

```nginx
# Keep the original status: API clients retry on 502-504 and must not see 200.
error_page 502 503 504 /__ayunis_updating.html;
location = /__ayunis_updating.html {
    internal;
    root /home/ayunis/apps/ayunis-core;
    # Missing file (e.g. before a release ships it) falls back to the plain 502.
    try_files /nginx-loader.html =502;
    add_header Cache-Control "no-store" always;
}
```

Do not add `proxy_intercept_errors on`: without it, nginx shows the page only
when it cannot reach the app, and 5xx responses from a running app pass through
unchanged.

Point `proxy_pass` at `http://127.0.0.1:3000`, not `localhost:3000`.
`localhost` resolves to both `::1` and `127.0.0.1`, which nginx treats as a
group: after one failed attempt during the restart it stops trying both for
10 seconds (`no live upstreams` in the error log), even once the app is
listening again. A single address is never marked unavailable.

nginx (`www-data`) must be able to pass through the home directory to read the
page. Grant it traverse-only access, then check and reload:

```bash
sudo setfacl -m u:www-data:x /home/ayunis /home/ayunis/apps /home/ayunis/apps/ayunis-core
sudo -u www-data test -r /home/ayunis/apps/ayunis-core/nginx-loader.html && echo readable
sudo nginx -t && sudo systemctl reload nginx
```

Without the access, nginx logs `stat() ... failed (13: Permission denied)` and
serves its plain 502 instead of the page.

### Request body size for chat image uploads

A chat message with images is sent as one multipart request. Each image may be
up to 20 MiB and a message up to 80 MiB in total (AYC-1377), enforced in
`ayunis-core-backend/src/domain/runs/presenters/http/image-upload/image-upload.constants.ts`.
A reverse proxy in front of the app must accept request bodies of at least that
size, or it rejects the upload with its own 413 before the request reaches the
app.

- **Caddy** (internal and production) has no request body limit by default, so
  nothing to configure there.
- **nginx** (staging and self-hosted) defaults `client_max_body_size` to 1 MB.
  Set it to at least `100m` (100 MiB, headroom above the 80 MiB limit plus the
  multipart overhead) in the `server` or `location` block that proxies to the
  app, then check and reload:

```nginx
client_max_body_size 100m;
```

```bash
sudo nginx -t && sudo systemctl reload nginx
```

Any other proxy or load balancer in front of the app needs the same minimum.

### Prerequisites

- Node.js 24 or higher
- npm
- Docker and Docker Compose
- PostgreSQL database (can be containerized)
- Sufficient disk space for embeddings and file storage

### Deployment Steps

1. **Clone the repository**

   ```bash
   git clone https://github.com/your-org/ayunis-core.git
   cd ayunis-core
   ```

2. **Create environment files**

   ```bash
   cp .env.example .env
   cp ayunis-core-backend/.env.example ayunis-core-backend/.env
   cp ayunis-core-frontend/.env.example ayunis-core-frontend/.env
   ```

3. **Configure environment variables**
   - Edit `ayunis-core-backend/.env` with your production values
   - See [Environment Configuration](#environment-configuration) for details
   - Critical variables: `JWT_SECRET`, `COOKIE_SECRET`, `MCP_ENCRYPTION_KEY`, `DATABASE_*`

4. **Start services**

   ```bash
   docker compose up -d --build
   ```

5. **Run migrations**

   ```bash
   cd ayunis-core-backend
   npm run migration:run
   ```

6. **Verify deployment**
   - Frontend: <http://your-domain:3000>
   - Backend API: <http://your-domain:3000/api>
   - Swagger UI: <http://your-domain:3000/api/docs>

## Upgrade Notes

Releases that need an operator action before or during the deploy. Entries
stay until the next major version; everything else upgrades by pulling the
new images and restarting.

### 2.83.1: large installs build the search indexes before upgrading

Two migrations add a column and indexes to `child_chunks`, the table of
document vectors. They run at startup inside the migration transaction. On a
large table that holds up startup and blocks writes to `child_chunks` for a
long time: 17 min for 613k vectors in a test, hours for millions. If
`child_chunks` holds more than about 100,000 rows, run
[the search index runbook](docs/runbooks/child-chunk-search-indexes.md) on the
running previous version first. The migrations then find the work done and
finish in milliseconds. Smaller installs upgrade as usual.

### 2.77.0: other sites can no longer frame Ayunis

Every HTML page now sends `Content-Security-Policy: frame-ancestors 'self'`,
so browsers refuse to show Ayunis inside an iframe on another site, such as an
intranet portal. Open Ayunis in its own tab or window instead. The Outlook
task pane and event runtime can be framed by the origins in
`OUTLOOK_ADDIN_FRAME_ORIGINS`. If your reverse proxy sets framing headers,
browsers apply both policies. [Outlook Add-in](#outlook-add-in) lists the
paths to allow.

### 2.71.0: direct uploads need a public MinIO host and an upload user

File uploads now go from the browser straight to MinIO (AYC-1541). Two things
must be in place before the deploy, otherwise every upload fails at the
browser step while the rest of the application keeps working.

1. **MinIO must be reachable from the browser.** Set `MINIO_PUBLIC_ENDPOINT`,
   `MINIO_PUBLIC_USE_SSL` and, if not 443, `MINIO_PUBLIC_PORT`; terminate TLS
   for that host in the reverse proxy and allow CORS for the app origin on the
   `minio` service (`MINIO_API_CORS_ALLOW_ORIGIN`). See
   [Object Storage (MinIO)](#object-storage-minio).
2. **Create the upload user.** Set `MINIO_UPLOAD_ACCESS_KEY` and
   `MINIO_UPLOAD_SECRET_KEY`. The shipped `docker-compose.yml` runs the
   `minio-init` service on every start; it creates the user with a write-only
   policy on `<bucket>/*/uploads/*` and the app waits for it. Deployments with
   their own compose file mirror that service and the `app` dependency, or run
   `scripts/minio-init-upload-user.sh` once. Without the two secrets the app
   signs with the root identity and logs a warning: uploads work, but a signed
   URL could then be turned into a copy of any object the holder can name.

Verify: `docker compose logs minio-init` ends with
`MinIO upload user '…' limited to <bucket>/*/uploads/*`, the backend log has no
"Signing browser uploads as the server-side storage identity" warning, and a
PDF uploaded in a chat becomes ready.

Optional: `AUDIO_MAX_UPLOAD_BYTES` raises the recording cap (default 25 MiB);
recordings up to three hours are transcribed whole with speaker labels.
`PDF_MAX_UPLOAD_BYTES` sets the largest PDF accepted through the browser
(default 100 MiB); the other document types stay at 25 MiB.
`ffmpeg` is part of the image. Migrations run automatically.

From the release that processes documents from disk (AYC-1729), the image
also ships `qpdf`. Nothing to configure; a custom image needs both binaries.

## Environment Configuration

### Critical Variables (Required)

These variables MUST be configured before deployment:

#### Application

- `APP_ENVIRONMENT`: Must be `'self-hosted'` for self-hosted deployments
- `PORT`: Internal container port (default: 3000)
- `FRONTEND_BASEURL`: Full URL of frontend (with https:// or http://)
- `ADMIN_TOKEN`: Secure token for admin API endpoints

#### Authentication

> **Note:** `JWT_SECRET` and `COOKIE_SECRET` have no default fallback. The
> application performs a boot-time check in every environment and refuses to
> start until both are configured.

- `JWT_SECRET`: Secure random string for signing JWT tokens

  ```bash
  openssl rand -hex 32
  ```

- `COOKIE_SECRET`: Secure random string for signing cookies

  ```bash
  openssl rand -hex 32
  ```

- `COOKIE_SECURE`: Set to `true` in production (requires HTTPS)

#### Database

- `POSTGRES_HOST`: Database hostname
- `POSTGRES_PORT`: Database port (default: 5432)
- `POSTGRES_USER`: Database username
- `POSTGRES_PASSWORD`: Secure database password
- `POSTGRES_DB`: Database name

#### Object Storage (MinIO)

> **Note:** MinIO credentials have no default fallback. The old insecure
> defaults (`minio` / `minio123`) have been removed. In production the
> application performs a boot-time check and refuses to start until credentials
> are configured.

- `MINIO_ROOT_USER`: MinIO access key / root user (also used to initialize the
  bundled MinIO container). Use a unique, non-default value.
- `MINIO_ROOT_PASSWORD`: MinIO secret key / root password. Generate with:

  ```bash
  openssl rand -hex 24
  ```

  Optionally override the app-side credentials independently of the container
  root user with `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY`.

- `MINIO_INTERNAL_ENDPOINT`: Hostname used for every server-side object and
  bucket operation. The bundled Docker Compose deployment fixes this to the
  local `minio` service and does not inherit it from shared secrets.
- `MINIO_INTERNAL_PORT` / `MINIO_INTERNAL_USE_SSL`: Internal connection port
  and TLS setting (defaults: `9000` / `false`).

- `MINIO_PUBLIC_ENDPOINT` / `MINIO_PUBLIC_PORT` / `MINIO_PUBLIC_USE_SSL`:
  Public MinIO host used only to sign URLs: direct source uploads from the
  browser (AYC-1541) and short-lived downloads of chat files handed to MCP
  servers (AYC-1878). The application never sends requests to it. When unset,
  the internal endpoint is used, which is what browsers reach in local
  development and CI; `NODE_ENV=production` requires `MINIO_PUBLIC_ENDPOINT`
  and `MINIO_PUBLIC_USE_SSL=true` at boot, rather than signing URLs no browser
  can reach or that an HTTPS origin blocks as mixed content. Deployments behind a reverse proxy set it to the public
  MinIO host (port defaults to `443` with SSL, `80` without) and must allow
  that host's CORS for the app origin (`MINIO_API_CORS_ALLOW_ORIGIN` on the
  MinIO service), including the `PUT` method and the `ETag` response header
  multipart uploads read.

  File handover to MCP servers needs this host reachable **from the internet
  over HTTPS**, not just from users' browsers: the MCP server fetches the file
  itself, and servers such as Accessful reject plain HTTP and private network
  addresses. Where object storage is only reachable from the intranet, uploads
  keep working but file handover fails with the MCP server's download error.

- `MINIO_UPLOAD_ACCESS_KEY` / `MINIO_UPLOAD_SECRET_KEY`: Dedicated MinIO user
  the application signs direct source-upload URLs with. **Required in
  production**; the app refuses to boot without it or when it equals the
  server-side identity. The user may only write under `<bucket>/*/uploads/*`
  and cannot read: MinIO honours a signed `PUT` as a server-side copy
  (`x-amz-copy-source`) authorised as the signer, so signing with the root user
  would let a URL holder copy any object they know the key of onto their
  upload. The bundled Compose stack provisions the user on every start through
  the `minio-init` service (`scripts/minio-init-upload-user.sh`). Deployments
  that run MinIO elsewhere run the same script against it once, with `mc` and
  the root credentials:

  ```bash
  MINIO_INIT_ENDPOINT=https://minio.example.org \
  MINIO_ROOT_USER=… MINIO_ROOT_PASSWORD=… \
  MINIO_UPLOAD_ACCESS_KEY=ayunis-uploads MINIO_UPLOAD_SECRET_KEY="$(openssl rand -hex 24)" \
  MINIO_BUCKET=ayunis ./scripts/minio-init-upload-user.sh
  ```

File downloads are streamed through the application after its normal access
checks. Browsers connect to MinIO directly only to upload source files via
short-lived pre-signed URLs issued per upload session.

#### Redis (Queues)

> **Note:** Redis must run with authentication in production. The application
> refuses to start without `REDIS_PASSWORD`, and the bundled Redis container is
> launched with `--requirepass "$REDIS_PASSWORD"`.

- `REDIS_PASSWORD`: Password for the Redis instance. Generate with:

  ```bash
  openssl rand -hex 32
  ```

#### MCP Integration (Required)

- `MCP_ENCRYPTION_KEY`: 64-character hex string for encrypting credentials

  ```bash
  openssl rand -hex 32
  ```

  - Must be set before starting the application
  - Application will fail to start if invalid
  - Used for AES-256-GCM encryption of MCP credentials

- `LOCABOO_4_URL`: Base URL of Locaboo 4 MCP server (if using Locaboo integration)
  - Example: `http://localhost:8080` or `https://locaboo.your-domain.com`

#### Connectors (Required for Connections)

- `CONNECTOR_ENCRYPTION_KEY`: 64-character hex string for encrypting connector
  credentials (e.g. a Microsoft 365 client secret). The backend refuses to
  start with `FEATURE_CONNECTORS_ENABLED=true` and no key, and with a
  malformed key either way. Without a key, Connections stay off and super
  admins can't switch them on. Use a key of its own, not `MCP_ENCRYPTION_KEY`.

  ```bash
  openssl rand -hex 32
  ```

#### Model Providers

At least one must be configured:

- `OPENAI_API_KEY`: OpenAI API key
- `ANTHROPIC_API_KEY`: Anthropic API key
- `MISTRAL_API_KEY`: Mistral API key
- `OLLAMA_BASE_URL`: Ollama server URL, used by chat and embedding models with
  provider `ollama`

### Optional Variables

- `DISABLE_REGISTRATION`: Set to `true` to disable new user registration
- `SMTP_*`: Email configuration (see README.md)
- `BRAVE_SEARCH_*`: Web search functionality
- `MINIO_BUCKET`: MinIO bucket name. The internal connection settings are
  described above; its endpoint hostname and credentials are required in
  production.
- `REDIS_HOST` / `REDIS_PORT`: Redis connection settings (the password itself is
  required — see above)
- `OUTLOOK_ADDIN_FRAME_ORIGINS`: comma-separated origins allowed to frame the
  Outlook task pane and event runtime. See [Outlook Add-in](#outlook-add-in).
- `FEATURE_EXCEL_ADDIN_ENABLED`: `true` turns the Excel add-in on for every
  organization; any other value turns it off for all, and its manifest and
  files then return 404. Unset, the manifest and files are served, and the
  feature flag settings decide whether an organization's users can sign in to
  the add-in (off by default; see
  [Letting super admins set feature flags](#letting-super-admins-set-feature-flags)).
  Independent of Outlook. Restart the backend after changing it.
- `EXCEL_ADDIN_FRAME_ORIGINS`: comma-separated origins allowed to frame the
  Excel task pane. Unset allows Excel on the web
  (`https://excel.cloud.microsoft`); setting it replaces that list. The Excel
  manifest and Microsoft 365 deployment are added separately.
- `FEATURE_OPARL_ENABLED`: `true` lets org admins link bodies of council
  information systems (OParl) to their organization and its chats search them.
  Off by default; unset, the feature flag settings decide (see
  [Letting super admins set feature flags](#letting-super-admins-set-feature-flags)). Independent of this flag, super admins add systems whose data
  is mirrored and synced daily from the API or ingestion worker, which then
  makes outbound requests to those public hosts. Their documents are downloaded
  and read (OCR for scans) and, once a super admin chose an OParl embedding
  model, embedded; these provider costs are the platform's, not any org's.
  Nothing is synced until a super admin adds a system.
  `INGESTION_OPARL_CONCURRENCY` sets how many OParl jobs (system syncs and
  document jobs) run at once per process (default `3`).
- `FEATURE_SLIDE_DECKS_ENABLED`: `true` lets the assistant create and change
  presentations (slide decks) for every organization; any other value turns
  that off for all. Off by default; unset, the feature flag settings decide (see
  [Letting super admins set feature flags](#letting-super-admins-set-feature-flags)).
  Decks that already exist stay viewable and exportable while it is off.
- `FEATURE_REMOTE_ENVIRONMENTS_ENABLED`: `true` lets org admins manage remote
  environments under Admin settings → Integrations for every organization; any
  other value turns that off for all. Off by default; unset, the feature flag
  settings decide (see
  [Letting super admins set feature flags](#letting-super-admins-set-feature-flags)).
  Environments that already exist are kept while it is off, and their
  environment runners are disconnected until it is on again. The API must run
  as a single instance (see
  [One API instance](#one-api-instance)).
- `OCR_MAX_CONCURRENCY`: OCR requests in flight per process (default `4`). The
  batches of one long PDF run in parallel and may use every slot, so the total
  against the Mistral account is this value times the number of API and worker
  processes.
- `OCR_IMAGE_TEXT_ENABLED`: Set to `false` to stop transcribing text inside
  pictures embedded in PDFs (default `true`). Use it when OCR is slow on picture
  pages; text inside pictures is then not searchable. The application refuses to
  start on any value other than `true` or `false`.
- `INGESTION_EARLY_EMBEDDING`: Embeds the chunks of a long PDF that later pages
  can no longer change while those pages are still in OCR (default `false`).
  The stored chunks and vectors are the same either way. Set to `true` to opt in
  after checking OCR and embedding capacity on the provider account. The
  application refuses to start on any other value.

### Validation Checklist

Before starting the application:

- [ ] `JWT_SECRET` is a secure random string
- [ ] `COOKIE_SECRET` is a secure random string
- [ ] `MCP_ENCRYPTION_KEY` is set and is 64 hex characters
- [ ] `CONNECTOR_ENCRYPTION_KEY` is set and is 64 hex characters if Connections should be available
- [ ] `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` are set to strong, non-default values
- [ ] `MINIO_INTERNAL_ENDPOINT` targets this deployment's own MinIO service
- [ ] `MINIO_PUBLIC_ENDPOINT` is the browser-reachable MinIO host and its CORS allows the app origin; for file handover to MCP servers it is also reachable from the internet over HTTPS
- [ ] `MINIO_UPLOAD_ACCESS_KEY` / `MINIO_UPLOAD_SECRET_KEY` name a MinIO user limited to `<bucket>/*/uploads/*`
- [ ] `REDIS_PASSWORD` is set to a secure random string
- [ ] `POSTGRES_*` variables point to valid database
- [ ] `FRONTEND_BASEURL` is set correctly
- [ ] At least one LLM provider is configured
- [ ] `COOKIE_SECURE=true` if using HTTPS (production requirement)
- [ ] All variables are escaped properly if containing special characters

## Database Migrations

### Running Migrations

Migrations are applied automatically on application start in most configurations. To manually run:

```bash
cd ayunis-core-backend
npm run migration:run
```

### Checking Migration Status

```bash
cd ayunis-core-backend
npm run migration:show
```

### Rolling Back Migrations

If needed, revert the last migration:

```bash
cd ayunis-core-backend
npm run migration:revert
```

### Creating Custom Migrations

For schema changes, TypeORM generates migrations:

```bash
cd ayunis-core-backend
npm run migration:generate "DescriptiveName"
```

Always review generated migrations before committing.

## MCP Integration Setup

### MCP v2 Simplified Authentication

Ayunis Core uses a simplified authentication approach for MCP integrations:

#### Supported Authentication Types

1. **NO_AUTH**: Public MCP servers requiring no authentication
2. **BEARER_TOKEN**: Simple API keys or tokens (e.g., Locaboo 3 API tokens)
3. **OAUTH**: Reserved for future standard OAuth 2.1 implementations

#### Locaboo 4 Integration Deployment

If deploying with Locaboo 4 integration:

1. **Configure Locaboo 4 MCP server** (external to Ayunis)
   - Ensure Locaboo 4 is running and accessible
   - Note the base URL (e.g., `http://locaboo-server:8080`)

2. **Set LOCABOO_4_URL in environment**

   ```bash
   LOCABOO_4_URL=http://locaboo-server:8080
   ```

3. **Create integration in admin UI**
   - Go to Admin Settings → Integrations → MCP
   - Click "Create Predefined Integration"
   - Select "Locaboo 4"
   - Provide Locaboo 3 API token
   - Test connection

4. **Enable integration for organizations**
   - Each organization admin must enable the integration
   - Users can then use Locaboo data in agents

#### Credential Encryption

All MCP credentials are encrypted at rest:

- Algorithm: AES-256-GCM
- Key: `MCP_ENCRYPTION_KEY` environment variable
- IV: Random per credential
- Output: Base64-encoded (IV + ciphertext + auth tag)

Encryption happens transparently; no application code changes needed for key rotation.

### Token Management

- **No automatic refresh**: Bearer tokens are stored and used as-is
- **Manual rotation**: Users can update tokens through the UI
- **Encryption key rotation**: See [Rotating MCP_ENCRYPTION_KEY](#rotating-mcp_encryption_key) below

## Outlook Add-in

`pnpm run build:surfaces` builds the web app and `apps/outlook` independently.
One backend image serves both builds. The Outlook pane configures bearer
authorization through the [shared API client](packages/api-client/README.md)
and uses the [shared chat runtime](packages/chat/README.md).

The [backend surface registry](ayunis-core-backend/src/config/surface-registry.ts)
defines the static prefix and the HTML documents allowed to load inside Outlook.
Each deployment renders its manifest for its `FRONTEND_BASEURL` at this address.

```text
https://<your-ayunis-host>/api/office-addins/outlook/manifest.xml
```

The manifest points Outlook at `<FRONTEND_BASEURL>/outlook/`, so
`FRONTEND_BASEURL` must be the public HTTPS address users reach Ayunis on.
Outlook refuses add-ins served over plain HTTP. The add-in ID is derived from
that address: changing `FRONTEND_BASEURL` makes Outlook see a different add-in,
and admins have to deploy the new manifest and remove the old one.

Outlook on the web and the new Outlook for Windows show the add-in in an
iframe. Ayunis allows these origins to frame the task pane
(`/outlook/taskpane.html`) and the event runtime
(`/outlook/events.html`). Other pages allow framing by Ayunis only.

```text
https://outlook.office.com
https://outlook.office365.com
https://outlook.cloud.microsoft
https://outlook.live.com
```

Outlook on the web for an on-premises Exchange Server runs on your own OWA
host. Set `OUTLOOK_ADDIN_FRAME_ORIGINS` to a comma-separated list of origins
(`https://`, host and optional port, no wildcards or paths) to replace the list
above, and include the Microsoft origins if mailboxes are in Exchange Online
too:

```bash
OUTLOOK_ADDIN_FRAME_ORIGINS=https://outlook.office.com,https://outlook.office365.com,https://outlook.cloud.microsoft,https://outlook.live.com,https://owa.example.org
```

If your reverse proxy adds `X-Frame-Options` or its own `frame-ancestors`,
allow the same origins for both Outlook HTML paths.

### Exchange Online (Microsoft 365)

In the Microsoft 365 admin center, go to **Settings > Integrated apps >
Upload custom apps**, choose **Office Add-in**, and upload the manifest file
or enter its URL.

When a release raises the manifest version, update the integrated app with
the new manifest. The update wizard lists the Outlook events the add-in
registers (composing a message, changing its recipients, attachments or
sender, and dismissing a notification); these take effect only once you
consent to the update.

### Exchange Server (on-premises)

The Microsoft 365 admin center does not reach on-premises mailboxes. Install
the add-in for the organization in the Exchange admin center
(**Organization > Add-ins > + > Add from URL** or **Add from file**), or with
Exchange PowerShell:

```powershell
New-App -OrganizationApp -Url https://<your-ayunis-host>/api/office-addins/outlook/manifest.xml -ProvidedTo Everyone -DefaultStateForUser Enabled
```

With `-Url`, the Exchange server itself downloads the manifest, so it must
reach that address directly; Exchange does not follow redirects. Otherwise
download the file and install it with
`New-App -OrganizationApp -FileData ([System.IO.File]::ReadAllBytes('<path>\manifest.xml'))`.

Exchange Server supports Outlook API requirement sets up to Mailbox 1.5, which
is what the add-in requires. Microsoft documents pinning the add-in pane for
Microsoft 365 subscribers only.

## Remote Environments

Municipalities connect their own files and tools as remote environments by
running the environment runner (`ghcr.io/ayunis-core/environment-runner`) on
their infrastructure. It connects out to Ayunis's API over HTTPS; the Ayunis
deployment needs no extra ports or proxy changes. The
[setup guide](apps/environment-runner/README.md) covers the `docker run`
command, proxies, the state volume and what the AI can access with the shell
on.

### One API instance

With remote environments enabled, the API process keeps the session of every
connected environment runner in memory, as it does for running chats. Run the
API as a single instance: behind several instances, a runner's requests and
the chats that use it can reach different processes. A restart ends every
session; runners open a new one by themselves.

Runners use ordinary HTTPS requests to `/api/environment-runner/…`: Core
answers each long poll within 25 seconds, below nginx's default
`proxy_read_timeout` of 60 seconds, and there is no WebSocket or streaming
response to configure.

## Configuration Updates

### Updating Environment Variables

1. **Edit environment file**

   ```bash
   nano ayunis-core-backend/.env
   ```

2. **Restart application**

   ```bash
   docker compose restart ayunis-core-backend
   ```

3. **Verify changes**
   - Check logs: `docker compose logs ayunis-core-backend`
   - Test functionality through UI or API

### Letting super admins set feature flags

Super admins set Recordings, Memory, Connections, OParl, the Excel add-in,
Read aloud and Slide decks under Super admin settings → Feature flags, without
a restart. For
an organization the first level that sets a flag wins: the
`FEATURE_*_ENABLED` variable in `ayunis-core-backend/.env` (`true` is on, any
other value off), the organization's own setting, the platform setting, else
the built-in default (off). A variable that is set, also to `false` copied
from an older `.env.example`, locks the flag for every organization, and the
page shows it as "Set by server configuration".

To hand a flag to the UI on a host:

1. Delete its line from `ayunis-core-backend/.env`, or leave it empty:
   `FEATURE_RECORDINGS_ENABLED`, `FEATURE_MEMORY_ENABLED`,
   `FEATURE_CONNECTORS_ENABLED`, `FEATURE_OPARL_ENABLED`,
   `FEATURE_EXCEL_ADDIN_ENABLED`, `FEATURE_READ_ALOUD_ENABLED`,
   `FEATURE_SLIDE_DECKS_ENABLED`, `FEATURE_REMOTE_ENVIRONMENTS_ENABLED`.
2. Restart the backend.
3. Check that the flag is no longer locked on the Feature flags page.

Removing a line that is `true` turns the feature off for every organization
until a super admin sets its platform setting to On, which is only possible
after the restart. Keep the line if the feature should stay on for everyone.
Connections stay locked off without `CONNECTOR_ENCRYPTION_KEY`, and Read aloud
without `MISTRAL_API_KEY`.

### Adding New Model Providers

Models are registered via the admin API, not environment variables.

```bash
curl -X POST http://localhost:3000/api/admin/language-models \
  -H "Content-Type: application/json" \
  -H "X-Admin-Token: YOUR_ADMIN_TOKEN" \
  -d '{
    "name": "gpt-4",
    "provider": "openai",
    "displayName": "GPT-4",
    "canStream": true,
    "canUseTools": true
  }'
```

Then restart the backend for changes to take effect.

### Rotating MCP_ENCRYPTION_KEY

MCP_ENCRYPTION_KEY can be rotated without data loss:

1. **Generate new key**

   ```bash
   openssl rand -hex 32
   ```

2. **Update environment**

   ```bash
   # Update ayunis-core-backend/.env
   MCP_ENCRYPTION_KEY=<new-64-char-hex-string>
   ```

3. **Restart application**

   ```bash
   docker compose restart ayunis-core-backend
   ```

4. **Decrypt with new key**: No action needed
   - Encrypted values in database were encrypted with old key
   - Application automatically decrypts with new key on first access
   - Note: Decryption will fail if old encrypted values exist and don't match new key
   - For seamless rotation, re-encrypt credentials before changing key

**Important**: Keep the old key available until all integrations are re-tested.

## Configuration Validation

The application validates critical configuration on startup:

### MCP Configuration Validation

```typescript
// MCP_ENCRYPTION_KEY validation (McpCredentialEncryptionService)
- Must be set and not empty
- Must be exactly 64 hexadecimal characters
- Must represent exactly 32 bytes
```

If validation fails:

```text
MCP_ENCRYPTION_KEY environment variable is not configured. Generate a key with: openssl rand -hex 32
```

or

```text
MCP_ENCRYPTION_KEY must be a 64-character hex string (32 bytes). Generate a key with: openssl rand -hex 32
```

### Resolving Validation Failures

1. **Check configuration**

   ```bash
   # Verify key format
   echo $MCP_ENCRYPTION_KEY | wc -c  # Should be 65 (64 chars + newline)
   echo $MCP_ENCRYPTION_KEY | grep -E '^[0-9a-fA-F]{64}$'  # Should match
   ```

2. **Generate new key**

   ```bash
   openssl rand -hex 32
   ```

3. **Update environment and restart**

   ```bash
   docker compose restart ayunis-core-backend
   ```

## Backups

### Setup

Backups are handled by `scripts/backup.sh`, which dumps Postgres and tars the MinIO volume. Run it on the host via cron.

**1. Configure cron (daily at 3 AM):**

```bash
crontab -e
```

Add this line (adjust the path to your checkout):

```text
0 3 * * * /opt/ayunis/ayunis-core/scripts/backup.sh >> /var/log/ayunis-backup.log 2>&1
```

**2. (Recommended) Off-site copies with Hetzner Storage Box:**

Order a [Storage Box](https://www.hetzner.com/storage/storage-box/) and configure SSH key access, then set `BACKUP_REMOTE` in your cron entry:

```text
0 3 * * * BACKUP_REMOTE="u123456@u123456.your-storagebox.de:backups/" /opt/ayunis/ayunis-core/scripts/backup.sh >> /var/log/ayunis-backup.log 2>&1
```

Backups are always written to `BACKUP_DIR` on the host first and then synced, so they use local disk space even when `BACKUP_REMOTE` is set. `BACKUP_RETENTION` prunes only the local copies; the sync does not delete anything on the remote.

**3. Verify backups are running:**

```bash
# Check the log
tail -20 /var/log/ayunis-backup.log

# List local backups
ls -lh /opt/ayunis/backups/
```

### Restore

```bash
# Source your env vars
source /opt/ayunis/ayunis-core/ayunis-core-backend/.env

# List available backups and restore interactively
./scripts/restore.sh
```

### Configuration

| Variable           | Default               | Description                      |
| ------------------ | --------------------- | -------------------------------- |
| `BACKUP_DIR`       | `/opt/ayunis/backups` | Local backup directory           |
| `BACKUP_RETENTION` | `5`                   | Days to keep local backups       |
| `BACKUP_REMOTE`    | (none)                | rsync target for off-site copies |

## Monitoring and Maintenance

### Health Checks

- **Frontend**: <http://your-domain/health> (Vite dev mode only)
- **Backend**: <http://your-domain/api/health>
- **MCP integrations**: Check via `/api/mcp-integrations` endpoint

### Logs

```bash
# View backend logs
docker compose logs -f ayunis-core-backend

# View frontend logs
docker compose logs -f ayunis-core-frontend

# View all logs
docker compose logs -f
```

### Database Maintenance

Periodically check database:

```bash
# Connect to database
docker compose exec postgres psql -U postgres -d ayunis

# Check table sizes
SELECT relname, pg_size_pretty(pg_total_relation_size(relid))
FROM pg_stat_user_tables
ORDER BY pg_total_relation_size(relid) DESC;
```

## Troubleshooting

### Application fails to start

**Check MCP encryption key**:

```bash
docker compose logs ayunis-core-backend | grep -i "encryption"
```

**Verify environment variables**:

```bash
docker exec ayunis-core-backend env | grep -E "(MCP|JWT|COOKIE|POSTGRES)"
```

### Database connection fails

1. Verify PostgreSQL is running
2. Check `POSTGRES_*` variables
3. Ensure database exists: `docker compose exec postgres createdb -U postgres ayunis`

### MCP integrations don't work

1. Verify `MCP_ENCRYPTION_KEY` is set
2. Check MCP server URL is accessible
3. Verify credentials are correct (test through admin UI)
4. Check logs for specific error messages

### Performance issues

1. Check database query performance
2. Monitor disk space for file storage and embeddings
3. Consider scaling PostgreSQL or MinIO separately

### Security concerns

1. Always use HTTPS in production (`COOKIE_SECURE=true`)
2. Rotate `JWT_SECRET` and `COOKIE_SECRET` periodically
3. Use strong, unique `ADMIN_TOKEN`
4. Regularly rotate `MCP_ENCRYPTION_KEY`
5. Keep secrets in environment variables, never in code
6. Use separate `.env` file for production (never commit to git)

## Support

For issues or questions:

1. Check application logs: `docker compose logs`
2. Review environment configuration
3. Consult the main [README.md](README.md)
4. Open an issue on GitHub with logs (redacting sensitive data)
