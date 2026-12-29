# Extensions

Extensions can be specific to a client or shared by multiple clients or tools. Use an extension for behavior outside the portable core, such as custom agents or commands.

## Rules

1. Extension namespaces are reverse-domain identifiers, such as `com.example.extension`.
2. The extension defines its fields, files, validation, and runtime behavior.
3. Put extension data under `extensions` in the root manifest, an MCP server entry, or a hook handler configuration.
4. Extension files belong in a top-level directory whose name exactly matches the namespace.
5. Clients ignore namespaces they do not implement without losing valid portable components.
6. An extension is not a way for a plugin author to make up fields that existing clients will automatically understand.

## Manifest data

```json
{
  "$schema": "https://agent-plugins.org/schemas/1.1.0/plugin.schema.json",
  "name": "example-plugin",
  "extensions": {
    "com.example.extension": {
      "setting": true
    }
  }
}
```

Each namespace value must be an object. The extension defines its contents.

## Extension files

```text
example-plugin/
├── plugin.json
├── skills/
└── com.example.extension/
    └── config.json
```

## Choose the right compatibility strategy

### The client implements an extension

Use its exact namespace, fields, and directory layout. Test failures in the extension separately from the portable components.

### The client supports Agent Plugins core but still discovers legacy add-ons

Keep the root manifest conforming. Follow the client's documented additive loading behavior for legacy hooks or agents, and label those files as client-specific. If that layout conflicts with strict portable packaging, generate a separate client distribution from the portable source.

### The client does not support Agent Plugins core

Keep the legacy plugin working and add a portable sibling package. Share underlying skill text, scripts, and server code where safe, but avoid symlinks that resolve outside either package root.
