# Theme packs

A theme pack changes how Ayunis Core looks without touching component code.
Users pick one under **Einstellungen → Allgemein → Themes**; Storybook shows
every pack in its **Theme** toolbar menu.

## Pack types

| Type     | Changes                                       | Light/dark                   | Example |
| -------- | --------------------------------------------- | ---------------------------- | ------- |
| `tokens` | Design tokens only: colours, radius, font     | Follows setting              | –       |
| `styles` | Tokens plus component styling via `data-slot` | Own look or its own variants | `pro`   |

Start with a `tokens` pack. Reach for `styles` only when the shape of the
components has to change (bevels, title bars, square corners).

## Structure

```text
themes/<id>/
├── index.ts    # manifest + `import './theme.css'`
└── theme.css   # everything scoped to `.theme-<id>`
```

Register the pack in [`index.ts`](./index.ts) by adding it to `MANIFESTS`.

### Manifest

```ts
import './theme.css';
import { THEME_API_VERSION, type ThemePackManifest } from '../types';

export default {
  id: 'my-pack', // → class `theme-my-pack`
  name: { de: 'Mein Pack', en: 'My pack' },
  description: { de: '…', en: '…' },
  author: 'Your name',
  version: '0.1.0',
  apiVersion: THEME_API_VERSION,
  kind: 'tokens',
  supportsDarkMode: true,
} satisfies ThemePackManifest;
```

## Writing the CSS

- **Scope everything to the pack class.** Use `:root.theme-<id>, .theme-<id>`
  for tokens: `:root.theme-<id>` outranks the default `:root` tokens in
  `styles.css`, the bare class covers the Storybook wrapper. Dark variants
  use `:root.theme-<id>.dark, .theme-<id>.dark`.
- **Tokens** are the CSS variables at the top of [`styles.css`](../styles.css)
  (`--background`, `--primary`, `--brand`, `--radius`, `--sidebar-*`, …).
  Redefine the ones you need; the rest keep their defaults.
- **Component styles** target `[data-slot='…']` (and `data-variant`,
  `data-state`, `data-size` where present), e.g.
  `.theme-<id> [data-slot='button'][data-variant='default']`. Grep
  `data-slot=` in `src/components/` for the full list.
- Keep pack CSS **unlayered**. Tailwind utilities sit in cascade layers, so
  unlayered rules win regardless of specificity. The flip side: hover, focus
  and open states must be restated in the pack.
- A button that opens a menu, popover or dialog (`asChild` trigger) carries
  the trigger's `data-slot` (e.g. `dropdown-menu-trigger`) instead of
  `button`, but keeps `data-variant`. Match buttons with
  `:is([data-slot='button'], [data-slot$='-trigger'][data-variant])`.
- Dialogs, menus and tooltips render in portals under `<body>`; the pack
  class is on `<html>`, so `.theme-<id> [data-slot='dialog-content']` reaches
  them.

## Contract and versioning

The token names and `data-slot` names are the public contract of a pack.
`THEME_API_VERSION` in [`types.ts`](./types.ts) is bumped when either changes
incompatibly; packs built for another version are not loaded.

## Testing a pack

```bash
./storybook up
```

Open <http://localhost:6006>, pick the pack in the **Theme** toolbar menu and
click through the components, including dialogs, menus and tooltips. Then try
it in the app under Einstellungen → Allgemein → Themes.

## Limits

- Only components from `@ayunis/ui` carry `data-slot`. App-specific parts
  (chat surface, progress orb, markdown) follow tokens but not pack styles.
- Icons come from lucide-react and stay as they are.
- Fonts: only use fonts whose licence allows bundling; otherwise list system
  fonts as fallbacks.
- Packs are loaded from this repository. Loading packs at runtime (uploaded
  by admins or from a marketplace) needs a separate design: arbitrary CSS
  can hide warnings, fake UI and send requests via `url()`.
