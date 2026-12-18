# Office platform adapters

Office readiness, host compatibility, language synchronization, dialog handoff,
and cookie-free bearer-session management live here. The selected app provides
its client identifier, login URL, refresh-token key and localization factory.

The entry points that need the selected app live in `apps/`: `apps/main.tsx`
waits for Office, validates the host and calls the generic
`bootstrap/mount-app.tsx`; `apps/dialog.ts` runs the sign-in dialog.
`apps/office-pane.html` and `apps/sign-in-dialog.html` are shared source
documents; Vite preserves the deployed manifest URLs.

`runtime.ts` is an auth adapter selected by each Office app. It creates
localization before allocating a session, configures that session's transport,
and releases it on disposal. Disposal invalidates pending refreshes without
signing out or clearing persisted refresh credentials. Refresh responses must
still belong to the same generation after their JSON body is decoded.

`features/office-sign-in` (`model/auth.ts`, `ui/auth-shell.tsx`) owns the Office
sign-in state machine and UI.
Pending host readiness cannot create a dialog after unmount. Session identity
includes organization, user and generation, so switching principals remounts
conversation state. Mail/workbook/document tools remain in their own apps.
