# Presentation blocks

Reusable visual compositions accept display data, labels and callbacks. They do not fetch data,
read generated API types, configure authentication, execute tools or navigate application routes.
Message content owns Markdown/token parsing and rendering; frontends supply inline renderers,
PII display values, translated copy and code-block presentation. Progress visuals and history
rows preserve their existing styles. CSS imports are package side effects and must survive builds.
