# Run protocol client

Framework-independent stream consumption, run state, cancellation and client-tool coordination.
Execution registrations contain callbacks only; visual tool cards remain frontend-owned.
A coordinator owns handled-call bookkeeping, scoped cancellation and deferred-result claims.
React adapters mount scopes and report observations; they do not repeat protocol decisions.
Reattachment rejects stale server listings and suppresses repeated failed attaches per thread/session.
Generated API DTOs, credentials, UI, navigation and storage policy are injected or remain outside.
