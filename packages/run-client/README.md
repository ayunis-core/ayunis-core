# Ayunis run client

Application-independent interaction with the existing Ayunis run protocol. The package owns stream consumption, run coordination, cancellation, reattachment handoffs and deferred client-tool results. It has no React, Office, generated API-client or authentication dependency.

Each frontend supplies its authenticated transport. Screens, React bindings, routing, tool execution, confirmation UI and storage policy stay in that frontend.

```ts
const client = createRunClient({ transport: endpoints });
await client.run({ threadId, text }, { onEvent });
client.stopThreadRun(threadId);
client.reset();
```

`reset()` aborts local connections and clears session-owned state. Explicit `stopThreadRun()` requests server cancellation through the supplied transport. Closing a view does not implicitly cancel a run.

`contracts.ts` contains only the protocol types consumed by this library, independent of either frontend's generated endpoint bindings. Keep them compatible with backend run events; affected frontend type checks validate their use with generated DTOs.

The legacy chat package temporarily re-exports these functions during migration. Existing React lifecycle tests continue to exercise the extracted implementation; pure helper tests live here.

Client-tool eligibility, dispatch, view-scope coordination, streamed/persisted message reconciliation, and run-reattachment policy live here. Frontends supply execution callbacks and keep only their React subscriptions/effects; no rendering registration or generated DTO is imported.
