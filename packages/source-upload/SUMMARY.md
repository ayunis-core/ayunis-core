# Direct source uploads

Framework-independent signed object-storage uploads (Uppy and its S3 plugin).
No generated endpoints, DTOs, HTTP transport, React, or session persistence belongs here.
Each frontend supplies the create, sign, complete and abort operations through its own generated API client.

`createSourceUpload` returns a handle for one attempt. Call `start()` to reserve, transfer and complete the upload. Call `cancel()` to stop it. Transfer progress reaches 1 when storage confirms the transfer; the start promise resolves when the API confirms completion.

Storage transfer failures reject with `SourceUploadTransferError` and preserve the original error as its cause. Cancellation rejects with `AbortError`, and errors from the app’s upload API retain their original types.

The transfer requires a non-empty session ID and an absolute HTTP or HTTPS signed URL before it sends file bytes.
