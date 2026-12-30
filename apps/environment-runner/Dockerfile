# Environment runner image (ghcr.io/ayunis-core/environment-runner).
# Build from the repository root:
#   docker build -f apps/environment-runner/Dockerfile .
#
# Two users share the group `workspace`: `runner` (10001) runs the runner and
# owns the credential in /var/lib/environment-runner (mode 0700), `command`
# (10002) runs the AI's commands and can't enter that directory. Files created
# by either stay changeable by the other (umask 002, shared group). With the
# shell on, the file tools' I/O runs in a helper process (the runner's node)
# with `command` as its effective user.
#
# `plugin` (10003, own group) runs the stdio MCP servers of Agent Plugins. With
# such servers, the runner lets the group `plugin` enter (not list) the state
# directory to reach the plugins' data in plugin-data/; the runner is a member
# so it can hand those directories to the group.

ARG NODE_IMAGE=node:22.24.0-trixie-slim

# ---- Build: one self-contained bundle (dist/main.cjs) ----
FROM ${NODE_IMAGE} AS build
RUN corepack enable
ENV HUSKY=0
WORKDIR /src
COPY . .
RUN pnpm install --frozen-lockfile --filter "@ayunis/environment-runner..."
# Appended to the runner version the runner reports to Ayunis.
ARG APP_REVISION
RUN APP_REVISION=$APP_REVISION pnpm --filter "@ayunis/environment-runner..." run build

# ---- Runtime ----
FROM ${NODE_IMAGE} AS runtime

# The runner switches to the command user and stops commands it started, so
# its own copy of node gets the SETUID, SETGID and KILL capabilities. Only the
# runner user can execute that copy; commands get no capabilities, since bash
# and the tools they run have none. chown clears file capabilities, so setcap
# comes last.
RUN apt-get update \
 && apt-get install -y --no-install-recommends tini libcap2-bin \
 && groupadd --gid 10000 workspace \
 && groupadd --gid 10003 plugin \
 && useradd --uid 10001 --gid workspace --groups plugin --no-create-home \
      --home-dir /nonexistent --shell /usr/sbin/nologin runner \
 && useradd --uid 10003 --gid plugin --no-create-home \
      --home-dir /nonexistent --shell /usr/sbin/nologin plugin \
 && useradd --uid 10002 --gid workspace --create-home \
      --home-dir /home/command --shell /bin/bash command \
 && chmod 0700 /home/command \
 && mkdir -p /opt/environment-runner /etc/environment-runner \
      /var/lib/environment-runner /workspace \
 && cp /usr/local/bin/node /opt/environment-runner/node \
 && chown runner:root /opt/environment-runner/node \
 && chmod 0500 /opt/environment-runner/node \
 && setcap cap_setuid,cap_setgid,cap_kill+ep /opt/environment-runner/node \
 && chown runner:plugin /var/lib/environment-runner \
 && chmod 0700 /var/lib/environment-runner \
 && chown runner:workspace /workspace \
 && chmod 2775 /workspace \
 && apt-get purge -y libcap2-bin \
 && apt-get autoremove -y \
 && rm -rf /var/lib/apt/lists/*

COPY --from=build /src/apps/environment-runner/dist/main.cjs /src/apps/environment-runner/dist/main.cjs.map /opt/environment-runner/

USER runner
WORKDIR /opt/environment-runner

# No VOLUME instruction: an anonymous volume per container would hide where
# the credential lives. Mount a named volume at /var/lib/environment-runner.
ENTRYPOINT ["/usr/bin/tini", "--", "/opt/environment-runner/node", "--enable-source-maps", "/opt/environment-runner/main.cjs"]
