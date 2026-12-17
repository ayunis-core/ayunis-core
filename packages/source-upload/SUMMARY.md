# Direct source uploads

Framework-independent signed object-storage uploads (Uppy and its S3 plugin).
No generated endpoints, DTOs, HTTP transport, React, or session persistence belongs here.
Each frontend supplies the create, sign, complete and abort operations through its own generated API client.
