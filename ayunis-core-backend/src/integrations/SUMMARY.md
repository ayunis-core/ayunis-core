External Integrations
Operational monitoring, Prometheus metrics, and outbound webhook delivery.

`core-connect/` groups independent authentication and subscription-sync modules. `auth/` exports a dedicated service guard; `subscription-sync/` exposes authenticated, provider-neutral synchronization routes.

The integrations module groups operational infrastructure and connections to external systems. `metrics/` exposes Prometheus counters and histograms for monitoring LLM inference, message throughput, and user activity at `/metrics` with optional basic auth. `queue-inspection/` exposes a protected, read-only Bull Board dashboard for the three source-processing queues at `/api/internal/queues`; it authorizes only `SUPER_ADMIN` sessions and projects job payloads to non-sensitive operational identifiers. `webhooks/` delivers lifecycle events (org, user, and subscription changes) as outbound HTTP POST calls to a configured URL using a port/adapter pattern. Monitoring and outbound delivery must not disrupt core business operations.

`core-connect/subscription-sync/` applies normalized commercial access snapshots supplied by Connect. It contains no provider client, webhook parser, entitlement mapping or reconciliation sweep. It validates persisted revisions and ownership while applying subscription, trial, Academy and outbox effects transactionally. Its generic lease endpoint coordinates the workers that run in Connect. See its SUMMARY.md for the service contract and failure behavior.

`office-addins/` renders and serves deployment-specific Microsoft Office installation manifests. It preserves stable add-in IDs, versioned launch documents and surface feature gating.
