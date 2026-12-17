# Browser HTTP transport

Framework-independent browser HTTP transport construction on native `fetch`.
`transport.fetch` returns the raw `Response` (streaming, speech, images); `transport.request` resolves the parsed body and rejects a non-2xx answer with an `ApiError` carrying `status`, the backend `code`, the `body` and the request. Both methods classify native Fetch failures as `ApiNetworkError` when Fetch rejects with a `TypeError`. They preserve cancellation and errors from authorization callbacks. Both share the bearer send and refresh path.
No generated endpoints, DTOs, configured singleton, React, or session persistence belongs here.
Each frontend injects authorization and owns its configured transport. Signed uploads live in `@ayunis/source-upload`.
