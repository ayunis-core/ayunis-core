# @ayunis/environment-protocol

The versioned contract between Ayunis Core and the environment runner, and
the MCP transport pair that carries MCP over it. The package has no HTTP code:
Core's controllers and the runner's HTTP client supply the requests.

| Entry point | Used by | Contents |
| --- | --- | --- |
| `@ayunis/environment-protocol` | both | zod schemas and types, paths, error codes, protocol version, liveness constants |
| `@ayunis/environment-protocol/mcp-client` | Core | `LongPollClientTransport` (needs `@modelcontextprotocol/client`) |
| `@ayunis/environment-protocol/mcp-server` | runner | `LongPollServerTransport` (needs `@modelcontextprotocol/server`) |

## Connection

The runner starts every request over plain HTTPS; Core never connects to the
runner. Paths are relative to Core's `/api` prefix (`ENVIRONMENT_RUNNER_PATHS`).
All endpoints except `register` authenticate with
`Authorization: Bearer <credential>`.

| Endpoint | Request | Success |
| --- | --- | --- |
| `POST environment-runner/register` | `RegisterRequest` (setup token) | 200 `RegisterResponse` (credential) |
| `POST environment-runner/sessions` | `OpenSessionRequest` (versions, manifest) | 200 `OpenSessionResponse` |
| `POST environment-runner/sessions/:sessionId/poll` | `PollRequest` | 200 `PollResponse` |
| `POST environment-runner/sessions/:sessionId/messages` | `PostMessagesRequest` | 204 |

- Core holds a poll for at most `LONG_POLL_MAX_HOLD_MS` (25 s); an empty batch
  means "poll again". The runner keeps exactly one poll open; it is the
  heartbeat. The runner aborts a poll after `POLL_REQUEST_TIMEOUT_MS`.
- Opening a session ends the environment's previous session.
- A runner is online while a poll is open or less than `ONLINE_WINDOW_MS`
  (60 s) after one ended (`isRunnerOnline`).
- Messages are MCP JSON-RPC. Each side numbers its messages from 1 per
  session. A poll acknowledges the highest number the runner received; Core
  sends every later message again until it is acknowledged, and both sides
  skip numbers they already have. A lost poll answer or a retried post
  therefore neither loses nor duplicates a message.
- A post carries at most `MAX_MESSAGES_PER_BATCH` messages and
  `MAX_POST_BODY_BYTES` (4 MiB) of JSON. Core and every proxy in front of it
  must accept request bodies of that size (Core's default `HTTP_BODY_LIMIT`
  is 5 MB). The runner never posts a message that doesn't fit on its own: a
  response is replaced by a JSON-RPC error (`-32603`, "Result too large") for
  the same request, any other message is dropped, and later messages are
  sent as usual.

## Versions and errors

`protocolVersion` is an integer (`ENVIRONMENT_PROTOCOL_VERSION`) sent with
`register` and `open session`. Bump it only for changes an older peer cannot
ignore: object schemas strip unknown keys, so adding optional fields keeps the
version. The manifest's optional `warnings` (plugins the runner loaded only in
part, for example without their hooks) was added this way.

Core parses runner bodies with `parseRunnerRequest`, which rejects an
unsupported version before validating anything else and returns the error body
and status to send. Every error has the shape `RunnerErrorResponse`, which
never changes between versions.

| `code` | Status | Runner reaction |
| --- | --- | --- |
| `invalid_request` | 400 | log, stop |
| `unsupported_protocol_version` | 400 | log `message` (it says which side to update), stop |
| `invalid_setup_token` | 401 | log, stop: an admin generates a new token |
| `invalid_credential` | 401 | log, stop: the credential was revoked or renewed |
| `session_ended` | 409 | open a new session |
| anything else (404 while the feature is off, 5xx, network) | | retry with `RECONNECT_BACKOFF` |

## Transports

Core creates one `LongPollClientTransport` per session and connects its MCP
`Client` to it. Do not await `client.connect()` inside the open-session
request: the `initialize` request only reaches the runner with its first poll,
which starts after that request returned.

```ts
const transport = new LongPollClientTransport();
void client.connect(transport);

// POST …/poll
return transport.poll(pollRequest, { signal: requestAbortSignal });
// POST …/messages
transport.receive(postMessagesRequest);
// online status
isRunnerOnline(transport.liveness());
```

`poll` and `receive` throw `SessionEndedError` once the transport is closed;
answer `session_ended`.

The runner creates one `LongPollServerTransport` per session and connects its
MCP server to it. `poll` and `post` send the HTTP requests; they throw
`SessionEndedError` when Core answers `session_ended` or `invalid_credential`,
which closes the transport. The transport retries every other error with
`RECONNECT_BACKOFF`.

```ts
const transport = new LongPollServerTransport({
  poll: (request, signal) => http.poll(sessionId, request, signal),
  post: (request, signal) => http.post(sessionId, request, signal),
});
await mcpServer.connect(transport);
```
