# Embedded conversation UI

This application owns its compact conversation, history, composer, Markdown,
attachments, tool rendering and local React hooks. It uses only the restricted
embedded generated API and does not import the Web frontend or legacy shared
chat package. The Web frontend owns its corresponding UI independently.

`compact-chat/` creates principal-scoped caches, drafts and navigation.
`screens/`, `widgets/` and `features/` compose the embedded screens.
`shared/` holds local configuration, presentation contracts and run adapters.
`@ayunis/run-client` owns the host-independent run protocol and connections;
local hooks adapt them to React and generated API DTOs.

Apps supply their own localized start content and host context/tool adapters.
The shared pane frame lives in `src/ui`. Web-only notification/release feeds,
favorites, and knowledge/MCP attachment operations are excluded. Disposal
releases local state and subscriptions without requesting server cancellation.
