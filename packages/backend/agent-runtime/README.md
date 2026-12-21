# @ayunis/agent-runtime

An independent TypeScript agent loop with provider, hook, tool, and event
contracts. The host resolves the model and supplies it directly:

```ts
import { run } from '@ayunis/agent-runtime';

for await (const event of run({
  instructions: 'You are a helpful assistant.',
  model,
  tools,
  messages,
  hooks,
})) {
  // text/thinking/tool snapshots, accepted messages, errors, and run_end
}
```

The runtime has no framework object or initialization step. Persistence,
model selection and credentials, tenancy, diagnostics, and telemetry remain
host concerns implemented through hooks and `RunContext`.

## Turns, calls, and retries

A **model turn** starts after the preceding tool phase and ends with an accepted
response or a terminal outcome. Every invocation of `ModelProvider.stream()`
is a distinct **model call**. Provider retries, empty-response recovery,
malformed-tool recovery, and the tool-disabled fallback are new calls in the
same turn.

A completion that exhausts its output token budget without an answer is
rejected as `output_limit` and is not replayed. Provider `refusal` and
`pause_turn` completions are retained as distinct finish/rejection reasons
and stop the turn without executing returned tools. Paused-turn continuation
is not supported. Ordinary unexplained empty completions keep bounded
recovery; truncated tool calls keep their existing repair/fallback policy.
All terminal calls still finalize their usage hooks before ending the run.

`RunInput.retry.maxRetries` is the one shared budget for all calls after the
initial call. It defaults to 3, so a turn opens at most four calls. Together
with `maxIterations`, this gives the run its hard model-call bound; there is no
second semantic or run-wide retry ceiling.

```ts
import { DEFAULT_RETRY_CONFIG, run } from '@ayunis/agent-runtime';

run({
  // ...
  retry: {
    maxRetries: 3,
    retryableProviderFailureKinds: [
      'connection',
      'timeout',
      'server',
      'rate_limit',
    ],
    retryableRejectionReasons: [], // e.g. ['context_length_exceeded']
    backoff: {
      initialDelayMs: 500,
      multiplier: 2,
      maxDelayMs: 8_000,
      jitterRatio: 0,
    },
    retryAfter: {
      precedence: 'retry_after', // or 'backoff'
      maxWaitMs: 30_000,
      jitterMs: 2_000,
    },
  },
});
```

`DEFAULT_RETRY_CONFIG` exports those documented defaults. Every field is
optional in `RunInput.retry` and is validated synchronously. A provider
`Retry-After` above `maxWaitMs` is not clamped: the failure is terminal rather
than keeping an interactive stream open beyond the accepted wait. With
`precedence: 'backoff'`, valid Retry-After values do not replace the configured
backoff. Child runs inherit their parent's resolved policy and may override any
part of it. The 500 ms initial delay avoids an immediate repeat request, the
factor of two gives transient failures progressively more recovery time, and
the 8 second cap keeps an interactive retry bounded. Backoff jitter is disabled
by default so retry timing remains deterministic and preserves prior host
behavior; deployments that need request spreading can opt in explicitly. An
honoured Retry-After is different: runs rate-limited together are told the same
wait, so up to `jitterMs` of random delay is added on top of the provider's
value (never subtracted, and not counted toward `maxWaitMs`) to keep them from
re-firing in the same second. Set `jitterMs: 0` for exact Retry-After timing.

`retryableRejectionReasons` lists the `ModelProviderError.rejectionReason`
values a host wants retried. A rejection is deterministic, so the runtime
retries it immediately, without backoff, and only within the same shared
budget; the host is expected to change the request in a `beforeModelCall`
hook first, for example by trimming history after `context_length_exceeded`.
The failed attempt exposes `rejectionReason` and, when the provider reported
it, `contextOverflowTokens` in its `afterModelCall` facts. The host can use
those facts to transform the following request.
Child runs do not inherit `retryableRejectionReasons`, because the hook that
changes the request may not inherit either; a child passes its own list.

The runtime never retries after text, thinking, or tool-call snapshots have
been emitted, after cancellation, or after a critical terminal hook failure.
Usage and finish metadata are not visible output. Neither is
`tool_call_started`, which names each tool call once (index, id, name) as soon
as the provider does, while its snapshots may still be held back; the call can
still be retried, so a consumer showing it must let the retry's output replace
it. The tool-disabled fallback emits none. Hook-emitted custom events do
not make provider replay unsafe; hooks that emit call-local events must make
them idempotent. The internal idle-watchdog abort carries the stable
`MODEL_CALL_IDLE_TIMEOUT` code so telemetry can suppress that raw control
signal while retaining the terminal classified timeout.

## Lifecycle hooks

Hooks run sequentially in registration order. Custom events emitted in
`beforeModelTurn` are yielded as soon as they are emitted, so a long-running
hook can report progress before it finishes; the turn's model call and an
early-closed iterator still wait for the phase to settle. Emits from the other
phases are yielded after their phase.

| Phase                 | Frequency                     | Typical use                                     |
| --------------------- | ----------------------------- | ----------------------------------------------- |
| `runStart`            | once                          | guards and initial run-state mutation           |
| `beforeModelTurn`     | once per logical turn         | persistent message/tool/instruction transforms  |
| `beforeModelCall`     | before every actual call      | authorization and call-local request transforms |
| `afterModelCall`      | exactly once per started call | usage persistence, diagnostics, telemetry       |
| `afterModelTurn`      | exactly once per turn         | accepted/partial message persistence            |
| `beforeToolCall`      | once per tool call            | approval and tool-call rewriting                |
| `afterToolCall`       | once per tool call            | result persistence and next-turn mutation       |
| `describeUnknownTool` | per call to an unknown tool   | host-specific error result for that call        |
| `runEnd`              | exactly once                  | run-scoped cleanup and terminal telemetry       |

Every call has a stable `modelCallId`, run ID, one-based turn and call sequence,
trigger, and the actual `ModelProvider`. `afterModelCall` receives a
discriminated outcome: `accepted`, `rejected` (`empty`, `no_final_answer`,
`malformed`, `invalid_fallback`, `output_limit`, `refusal`, or `pause_turn`),
`provider_failure`, `aborted`, or `consumer_abandoned`. Outcomes include usage,
partial/final message state,
finish reason, visible-output state, duration, normalized error where
applicable, and provider failure facts. Terminal hooks share one frozen
outcome context with deeply isolated and frozen output, usage, error, and
provider-fact data, so no hook can rewrite canonical values observed by later
hooks or the run. `afterModelTurn` and `runEnd` likewise receive deeply isolated,
frozen message snapshots. Their public types mirror that deep immutability.

`afterModelCall` and `runEnd` expose only the immediate controls (`context`,
`abort`, and `emit`); they do not expose buffered mutation methods whose writes
would have no later request to affect. `afterModelTurn` retains the full mutation
API because its changes intentionally apply to the next turn.

`beforeModelCall` receives an immutable request snapshot. Its mutation methods
transform only that call. Every retry starts from canonical turn state, so a
call-local anonymization or trimming transform cannot compound across retries.
Provider-independent sanitation then removes null tool inputs disallowed by
the active JSON schema without mutating canonical messages. Hooks without a
`beforeModelCall` callback do not incur request-snapshot construction.
Persistent mutations belong in run/turn or tool hooks, not model-call terminal
hooks.

`modelCallInterrupted` remains as a deprecated type-level compatibility member
but is no longer invoked. Use `afterModelCall` and inspect `ctx.outcome`.

### Terminal hook failures

`beforeModelTurn` and `beforeModelCall` fail fast. All registered
`afterModelCall`, `afterModelTurn`, and `runEnd` hooks are invoked even when an
earlier terminal hook fails. Terminal hooks are critical by default:

```ts
const telemetryHook = {
  name: 'telemetry',
  terminalFailureMode: 'best_effort',
  // Or use afterModelCallFailureMode / afterModelTurnFailureMode.
  afterModelCall(ctx) {
    // ...
  },
};
```

A critical call or turn hook failure prevents retry, tool execution, and the
next paid call. When a provider call and a critical call hook both fail, the
hook failure is surfaced with the provider failure retained as structured
metadata. `runEndFailureMode` remains supported as a deprecated phase-specific
alias. `runEnd` receives an isolated, frozen terminal error so one hook cannot
rewrite the value seen by later hooks or the subsequent `error` event. Run-end
failures produce `finalization_error` events without replacing the already
determined run outcome; a critical failure rejects iterator close when the
consumer has abandoned the stream.

## Cancellation and idle timeout

Each model call receives its own `AbortSignal`. The runtime combines host
cancellation, hook abort, the per-call idle timer, and consumer abandonment;
it closes the provider iterator, suppresses late chunks, and awaits call,
turn, and run terminal hooks. Retry backoff is abortable. Terminal hooks do not
receive the already-aborted provider signal. If cancellation arrives while
`afterModelCall` is pending for an otherwise accepted call, the hooks finish,
`afterModelTurn` receives `consumer_abandoned` or `aborted` with that call
attached, and the assistant message is not accepted into canonical state.

`modelCallIdleTimeoutMs` defaults to
`DEFAULT_MODEL_CALL_IDLE_TIMEOUT_MS` (180,000 ms) and is validated as a
positive number. An idle timeout before any provider chunk is classified as
stream establishment; after any chunk, including usage-only metadata, it is
stream consumption. A timeout before visible output is retryable subject to the
shared retry policy; after visible output it is terminal. Parent cancellation
is combined into child-run cancellation.

## Errors and usage

Portable provider kind, stage, upstream status, safe request ID, retry timing,
and transport facts are retained in `afterModelCall`. If the call is terminal,
the existing `error` event also includes `modelCall` identity and
`providerFailure`, or `modelCallRejection` with the rejected outcome's reason;
recovered calls do not add consumer lifecycle events. These facts come from the
terminal call, so they remain when a critical hook failure replaces its error.
An expired per-call idle timer is the `timeout` failure that carries
`idleTimeoutMs`. Hosts classify failures from these facts, never from error
messages. Raw provider causes are never serialized into events.

Call outcomes and `run_end.usage` preserve all four provider-reported token
dimensions exactly once:

- `inputTokens`
- `outputTokens`
- `cacheReadInputTokens`
- `cacheWriteInputTokens`

## Tools and child runs

The tool calls of one model turn execute concurrently, at most eight at a
time. `beforeToolCall` hooks run in call order and each call starts once its
hooks have run; a tool marked `exclusive` runs alone, after the calls before it
have settled and before the calls after it start. Tool emits, `afterToolCall`
hooks, and `tool_result` events follow in call order regardless of completion
order. Cancellation, a hook abort, or a fatal tool error cancels running calls
through `ctx.signal`, gives calls that have not started a synthetic aborted
result, and the phase still waits for every started call to settle.
`afterToolCall` receives `isLastToolCall`, an outcome of `success`, `error`,
or `aborted`, and `endsRun`, which is true when the run completes after this
tool phase because the turn called an externally handled tool and every call
passed input validation. The `tool_result_message` event carries the same
`endsRun`. Executable tools may return a
string or `{ result, isError, errorCode? }`. A failed result keeps the tool's
`errorCode`, and a fatal tool error the code of its `AgentRuntimeError`, in
`afterToolCall`, the `tool_result` event and the result content. Tool output is capped at 200,000 characters.
Malformed tool arguments are never executed. After recovery consumes the last
retry, the final call disables tools and asks for a direct answer.

A call to a tool that is not in the current tool set gets an error result:
the first `describeUnknownTool` hook that returns a string supplies it, and
otherwise the call gets a generic not-found result. The runtime never runs or
adds a tool for such a call.

A tool without `execute` is handled externally: its call gets the result
`Tool execution is handled externally`, and the run completes once the tool
phase has settled. A tool marked `needsApproval` is never run by the runtime.
When every call of a turn passes `validateInput` and at least one needs
approval, the run completes right after `afterModelTurn` without a tool
phase: no call of that turn runs, no tool hooks fire, and no `tool_result`
events or results exist, so the host can ask for approval and settle the
calls in a later run. When any call of the turn has invalid input or names an
unknown tool, the tool phase runs as usual so the model can correct it, and
the calls needing approval get an error result asking the model to repeat
them. `hasToolCallNeedingApproval(message, tools)` tells a host whether a
turn pauses this way, for example to mark its calls in `afterModelTurn`.

Tools can call `ctx.runChild(...)`. Child contexts read through to parent
values while keeping writes local. Hooks, retry policy, idle timeout, and
cancellation inherit unless explicitly overridden; hook contexts always carry
the child's actual provider. Individual hooks can set
`inheritToChildRuns: false` when their state or side effects belong only to the
root run. Omitting the property preserves default inheritance, and explicit
child `hooks` still replace the inherited set.

## Development

```bash
pnpm --filter @ayunis/agent-runtime run test
pnpm --filter @ayunis/agent-runtime run typecheck
pnpm --filter @ayunis/agent-runtime run lint
pnpm --filter @ayunis/agent-runtime run build
pnpm --filter @ayunis/agent-runtime run deps:check
```
