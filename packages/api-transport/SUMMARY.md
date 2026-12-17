# Browser HTTP transport

Framework-independent browser HTTP transport construction.
No generated endpoints, DTOs, configured singleton, React, or session persistence belongs here.
Each frontend injects authorization and owns its configured transport. Signed uploads live in `@ayunis/source-upload`.
