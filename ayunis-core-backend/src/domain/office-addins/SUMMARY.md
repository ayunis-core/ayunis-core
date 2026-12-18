# Office Add-ins Module

## Purpose

Serves the manifests that Microsoft 365 and Exchange admins deploy to install
Ayunis Core as an Office add-in. Outlook is always available; Excel follows
the ExcelAddin feature flag and Word the WordAddin feature flag.

## Serving manifests

`GET /api/office-addins/:surface/manifest.xml` is public, excluded from
OpenAPI, and served by `GetOfficeAddinManifestUseCase`. It answers 404
(`OFFICE_ADDIN_MANIFEST_NOT_FOUND`) for a surface without a manifest and for a
surface whose registry `featureFlag` server config switches off. Nobody is
signed in, so an org's own setting doesn't apply here: an org with the flag
off is refused when signing in to the add-in, and its admins don't see the
download. Only a rendered manifest gets
`application/xml` and `Cache-Control: no-cache`.

`OFFICE_ADDIN_MANIFESTS` maps every surface whose registry entry has a
`manifest` to its renderer; the compiler requires an entry for each.
Task-pane hosts (Excel and Word; later PowerPoint) are one `TaskPaneHost`
value rendered by `renderTaskPaneManifest`: name, localized display name
and description, permissions, add-in ID namespace, manifest version,
Office host and requirement set. Outlook is a `MailApp`
with launch events and keeps its own renderer.

`testing/*.golden.xml` hold the Outlook and Excel manifests as
deployed. Their spec fails on any byte change: a changed Id is a new add-in
every tenant must redeploy, and other changes only apply with a higher
version. Update a golden file only together with a deliberate version bump.

The `Office add-in manifests` workflow renders every manifest in
`OFFICE_ADDIN_MANIFESTS` with
`pnpm --filter core-backend office-addins:manifests <base-url> <out-dir>`
and validates each with Microsoft's `office-addin-manifest` validator, which
calls Microsoft's online validation service.

## Excel manifest

`GET /api/office-addins/excel/manifest.xml` returns 404 while server config
switches the Excel add-in off (`FEATURE_EXCEL_ADDIN_ENABLED` other than
`true`). When enabled it renders an add-in-only `TaskPaneApp`
manifest for `FRONTEND_BASEURL` with Excel's
`Workbook` host, ExcelApi 1.2, `ReadWriteDocument`, and one Home-ribbon button
that opens the existing `/excel/taskpane.html` build. ExcelApi 1.2 is the
minimum for the values-only used-range reads performed by the task pane.

Excel uses its own stable deployment-derived add-in ID namespace, so it can be
installed beside Outlook and staging can be installed beside production. Its
icons are served by the Excel build under `/excel/assets`.

## Word manifest

`GET /api/office-addins/word/manifest.xml` returns 404 while server config
switches the Word add-in off. When enabled it renders a `TaskPaneApp` for the
`Document` host with WordApi 1.1, matching the Word pane's startup check, and
`ReadWriteDocument` permissions. Its Home-ribbon button loads
`/word/taskpane.html`, and its icons are served by the Word build under
`/word/assets`. Word's stable deployment-derived ID uses its own namespace.

## Outlook manifest

`GET /api/office-addins/outlook/manifest.xml` returns the add-in-only XML
manifest rendered for this deployment's `FRONTEND_BASEURL`
(`renderOutlookManifest`). The backend surface registry supplies the static
prefix and launch document paths. How admins install it is in
`DEPLOYMENT.md` ("Outlook Add-in").

- **Id** is derived from the base URL and Outlook's namespace
  (`outlookAddinId`): stable across
  releases, different per deployment, so staging and production can be
  installed side by side in one tenant. Changing the derivation or the base URL
  makes it a new add-in that every tenant must deploy again.
- **Version** (`OUTLOOK_MANIFEST_VERSION`) must be bumped whenever the manifest
  changes; Microsoft 365 only applies a higher version.
- **Names**: the add-in is "Ayunis Core für Outlook" / "Ayunis Core for
  Outlook", so admins can tell it apart from later Word or Excel add-ins in
  the admin center. Its ribbon group and button are "Ayunis Core"; the tooltip
  and description say "Ayunis Core" too, in German and English.
  `ProviderName` is the company, Ayunis.
- **Buttons**: one task pane button when reading and one when composing a
  message, both pinnable. Each opens `/outlook/taskpane.html?surface=<surface>`
  (`messageRead`, `messageCompose`), so the pane can serve both differently
  without a manifest change.
- **`manifestVersion`**: the pane URLs in the VersionOverrides 1.1 block also
  carry `manifestVersion=<OUTLOOK_MANIFEST_VERSION>`. A feature that needs
  something only a newer manifest declares (such as a launch event) checks a
  minimum version there instead of adding its own URL flag. The legacy
  `FormSettings` URL and the 1.0 block carry none: their clients cannot run
  launch events.
- **Requirement sets**: Mailbox 1.5 for the VersionOverrides 1.1 block, which
  pinning needs and Exchange Server (on-premises) still supports; 1.3 for the
  1.0 block read by older clients. `SupportsSharedFolders` only takes effect on
  clients with Mailbox 1.8 (shared folders) and 1.13 (shared mailboxes).
- **Permissions** are `ReadWriteItem`: read and change the message the add-in
  is opened on. No Microsoft Graph scopes are requested.
- **Launch events** (1.1 block only): `OnMessageCompose`,
  `OnMessageRecipientsChanged`, `OnMessageAttachmentsChanged`,
  `OnMessageFromChanged` and `OnInfoBarDismissClicked`. They are registered
  ahead of any feature, so later features ship through the code at our URLs
  instead of a manifest every tenant admin must redeploy. Each `FunctionName`
  is the event's name in camel case (`onMessageCompose`, …), never a
  feature's. All of them run in one runtime: `/outlook/events.html` in
  browser-based Outlook, `/outlook/events-classic.js` in classic Outlook on
  Windows. Both register every name and call `event.completed()` at once; no
  handler does anything yet.
  - An added event appears in the Microsoft 365 admin center's update wizard
    and only takes effect once an admin consents to the update.
  - Send events (`OnMessageSend`, `OnAppointmentSend`) can hold back the
    user's mail, so adding one needs a deliberate decision.
  - Automatic activation requires admin deployment of the manifest.

The Outlook task pane and event runtime are built by `embedded-apps`; its icons
are static files in `embedded-apps/src/apps/outlook/public/assets`. Outlook on the web shows the
pane and runs `events.html` in an iframe, so both pages must stay frameable by
the Outlook origins.
