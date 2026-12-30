# Environment runner

The environment runner connects a directory on your own infrastructure to
Ayunis as a remote environment. It offers exactly what you allow: the files of
one working directory (read-only or read and write), optionally a shell, the
instructions in `AGENTS.md`, the skills in `.agents/skills`, and the skills
and tools of [Agent Plugins](https://agent-plugins.org/). It connects
out to Ayunis over HTTPS; no inbound port is opened, and corporate proxies are
supported.

## Setup

1. In Ayunis, an org admin creates the environment under Admin settings →
   Integrations → Remote environments and copies the setup token. The token
   works once and expires after 24 hours.
2. Start the runner on a host with outbound HTTPS access to Ayunis:

```sh
docker run -d --name ayunis-environment --restart unless-stopped \
  -e AYUNIS_API_URL=https://core.ayunis.com/api \
  -e AYUNIS_SETUP_TOKEN=<setup token> \
  -v ayunis-environment-state:/var/lib/environment-runner \
  -v /srv/ratsprotokolle:/workspace:ro \
  ghcr.io/ayunis-core/environment-runner:latest
```

On the first start the runner exchanges the setup token for a credential and
stores it in the state volume. Later starts reuse it, so the setup token in
the command doesn't matter anymore. Keep the state volume: without it, the
runner needs a new setup token.

To connect the runner again after the environment was disconnected, or to move
it to another host, generate a new setup token in the admin settings and start
the runner with it. A setup token the runner hasn't used yet always replaces
the stored credential.

The runner exits with a log message (`docker logs ayunis-environment`) when it
can't continue: an invalid configuration, a used or expired setup token, a
revoked credential, or an Ayunis version that doesn't support this runner
version. It keeps retrying while Ayunis is unreachable.

## Configuration

Environment variables:

| Variable | Purpose |
| --- | --- |
| `AYUNIS_API_URL` | Ayunis API URL including `/api`, shown with the setup token. Default `https://core.ayunis.com/api` (Ayunis cloud); self-hosted instances must set their own API URL. The install command from the admin settings always sets it. |
| `AYUNIS_SETUP_TOKEN` | Setup token from the admin settings. Required until the first connection. |
| `HTTPS_PROXY`, `HTTP_PROXY`, `NO_PROXY` | Proxy for the connection to Ayunis, for example `http://proxy.example.local:3128`; credentials in the URL are supported. |
| `NODE_EXTRA_CA_CERTS` | PEM file with additional trusted certificates, for proxies that inspect TLS. Mount it into the container. |
| `ENVIRONMENT_RUNNER_CONFIG` | Path of the configuration file. Default `/etc/environment-runner/config.yaml`. |

Everything else is set in the configuration file. Without one, the defaults
apply: files read-only, shell off. Mount your file with
`-v /etc/ayunis/environment.yaml:/etc/environment-runner/config.yaml:ro`.

```yaml
# Directory inside the container whose files the AI works with.
workingDirectory: /workspace

# read-only: only the read tool. read-write: also write and edit.
files: read-only

shell:
  # Offers the bash tool.
  enabled: false
  # Regular expressions checked against the command text. With
  # allowedCommands set, a command must match one of them; a command
  # matching a forbidden pattern is refused.
  allowedCommands: []
  forbiddenCommands: ['\brm\b', '\bcurl\b']
  # Every command is stopped after this many seconds.
  maxTimeoutSeconds: 300
  # Variables commands get, besides PATH and HOME (/home/command unless
  # set here). Nothing else of the runner's environment is passed on; the
  # runner's own variables (AYUNIS_*, proxy settings, NODE_*) can't be
  # inherited.
  environment:
    inherit: [LANG, LC_ALL, TZ]
    set: {}

# Absolute paths of Agent Plugin directories inside the container.
plugins: []
# The user that runs the plugins' stdio MCP servers. Only change it in an
# image of your own that has a matching user.
pluginUser: { uid: 10003, gid: 10003 }
```

Unknown keys are rejected so a misspelled limit can't go unnoticed. Changes to
the working directory or the configuration apply after a restart
(`docker restart ayunis-environment`).

### Working directory

- `AGENTS.md` in the working directory becomes the environment's
  instructions. Admins see it read-only in the admin settings.
- Each directory in `.agents/skills` with a `SKILL.md` (frontmatter `name`
  matching the directory, and `description`, as in the
  [Agent Skills specification](https://agentskills.io/specification)) is
  offered as a skill. Invalid skills are skipped and listed with the reason in
  the admin settings.
- `AGENTS.md`, skills and the files the AI reads must lie inside the working
  directory; symbolic links that lead outside are not followed.

### Agent Plugins

Each path under `plugins` is loaded as an
[Agent Plugin 1.1.0](https://agent-plugins.org/specification). Mount plugins
read-only and outside the working directory, for example
`-v /srv/ayunis-plugins/ratsinfo:/opt/plugins/ratsinfo:ro`. A plugin the AI
could change is refused, because its code runs with the plugins' credentials:
with files read-write, one with a file or directory, also behind a link, in
the working directory; with the shell on, one with a file or directory, also
behind a link or above the plugin, that the command user owns or that is
writable for a group or for everyone, unless it is on a read-only mount whose
files aren't also mounted writable elsewhere (for example as part of the
working directory).

- `plugin.json` is validated. Unknown fields are ignored with a warning; any
  other error skips the plugin.
- Each directory in `skills/` with a `SKILL.md` is offered as a skill. The AI
  reads it, and the files it refers to, with the `read` tool.
- The MCP servers in `mcp.json` are started (`stdio`) or connected
  (`streamable-http`) when the runner starts. Their tools are offered as
  `<plugin>__<server>__<tool>`, for example `ratsinfo__ris__search`. Calls,
  progress and cancellation are passed through; a result of more than
  1,000,000 characters is replaced by an error. Legacy `sse` servers are not
  supported.
- `hooks.json` is ignored; the admin settings show a warning.
- Everything is read once at start: after changing a plugin, restart the
  runner. A server that stops is not restarted; its tools fail until the
  runner restarts.

An invalid plugin, skill or server is skipped, and the admin settings show
which one and why; everything else keeps working. The runner's log
(`docker logs ayunis-environment`) shows the same, plus what stdio servers
write to stderr.

**stdio servers** run as the user `plugin` (uid 10003, gid 10003), with the
plugin directory as working directory unless `mcp.json` sets `cwd`. Their
environment holds only `PATH`, `LANG`, `LC_ALL`, `TZ`, the `env` from
`mcp.json`, `PLUGIN_ROOT`, and `PLUGIN_DATA`, which is also `HOME`. The
runner's own variables, including proxy settings, are not passed on.

**`PLUGIN_DATA`** is `/var/lib/environment-runner/plugin-data/<plugin name>`,
in the state volume, so it survives restarts and updates of the plugin. The
user `plugin` may write to it; commands run by the AI can't enter the state
directory, so they can't read it. All plugins' servers share the user
`plugin`, so they can read each other's data: configure only plugins you
trust alike.

**Credentials of MCP servers** are the servers' own business: Ayunis and the
runner never store or pass any on. Give a server its credential through a file
only the plugin user can read, for example
`-v /etc/ayunis/ris-token:/run/secrets/ris-token:ro` after
`chown 10003:10003 /etc/ayunis/ris-token && chmod 400 /etc/ayunis/ris-token`,
or let the server keep it in `PLUGIN_DATA`. Don't put credentials into
`mcp.json` (`env`, `args`, `headers`): commands can read plugin directories
mounted for everyone, and the command lines of running processes.

**streamable-http servers** are reached from the runner, inside your network.
Their URL must use HTTPS unless the host is `localhost` or a loopback
address. The runner uses `HTTPS_PROXY`/`NO_PROXY` and `NODE_EXTRA_CA_CERTS`
for them as for the connection to Ayunis, so add internal hosts to `NO_PROXY`
when you use a proxy. Headers from `mcp.json` are sent as they are; redirects
are not followed.

## Files, users and the shell

The image runs the runner as the user `runner` (uid 10001) and every command
as the user `command` (uid 10002). Both belong to the group `workspace`
(gid 10000), so files created by the AI's file tools and by its commands stay
changeable by both.

- **Read-only** (`files: read-only`): mount the working directory with `:ro`.
  With the shell on, the runner refuses to start otherwise, because commands
  could still change the files.
- **Read and write** (`files: read-write`): the host directory must be
  writable by gid 10000, for example
  `chgrp -R 10000 /srv/files && chmod -R g+rwX /srv/files && find /srv/files -type d -exec chmod g+s {} +`.
- **The connection credential** lives in `/var/lib/environment-runner`, which
  only the runner user can enter (with stdio plugin servers, the group
  `plugin` may also pass through to `plugin-data/`). Commands don't get the
  runner's environment variables and can't read the credential.
- **With the shell on, the file tools work as the command user**: a helper
  process with the command user's permissions opens every file in the
  working directory, so a command that swaps a directory for a symbolic link
  while a file tool runs reaches nothing it couldn't reach itself. Only the
  saved output of long commands and the skills of plugins, which commands
  can't change, are read by the runner itself.

> **With the shell on, the AI can read everything the command user can read
> in the container**: the working directory, mounted files, the configuration
> file, and anything it can reach over the network from the host. Mount only
> what the AI should see, don't put secrets into the configuration file, and
> restrict network access with Docker's network options if needed. Forbidden
> command patterns prevent mistakes; they are not a security boundary.

Commands have no root rights and no capabilities. To switch to the command
user and stop commands, the runner's own process holds the capabilities
`SETUID`, `SETGID` and `KILL`, which Docker grants by default. If you drop
capabilities, keep these three
(`--cap-drop ALL --cap-add SETUID --cap-add SETGID --cap-add KILL`). Don't
set `--security-opt no-new-privileges` or a different `--user`: the runner
then can't start, or refuses to start with the shell on.

To offer more command-line tools, build your own image on top:

```dockerfile
FROM ghcr.io/ayunis-core/environment-runner:latest
USER root
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils ripgrep \
 && rm -rf /var/lib/apt/lists/*
USER runner
```

## Development

```sh
pnpm --filter "@ayunis/environment-runner^..." build   # workspace packages
pnpm test        # unit and connection tests against an in-process fake Core
pnpm build       # dist/main.cjs, a single bundle

# Image tests: build the image from the repository root, then
docker build -f apps/environment-runner/Dockerfile -t environment-runner:test .
ENVIRONMENT_RUNNER_IMAGE=environment-runner:test pnpm test:image
```

The image tests start containers that reach a fake Core on the Docker host as
`host.docker.internal`, and remove them afterwards. Outside the image, the
state directory can be set with `ENVIRONMENT_RUNNER_STATE_DIR`.
