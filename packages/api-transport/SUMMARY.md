# Browser HTTP transport

Framework-independent browser HTTP transport construction on native `fetch`.
`transport.fetch` returns the raw `Response` (streaming, speech, images); `transport.request` resolves the parsed body and rejects a non-2xx answer with an `ApiError` carrying `status`, the backend `code` and the `body`. Both share one bearer path: send, refresh once after a 401, then report unauthorized.
No generated endpoints, DTOs, configured singleton, React, or session persistence belongs here.
Each frontend injects authorization and owns its configured transport. Signed uploads live in `@ayunis/source-upload`.

`@ayunis/api-transport/axios` builds the axios client the Web frontend's generated requests still use; it goes away with AYC-2640.
