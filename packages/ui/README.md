# @ayunis/ui

Private workspace package containing Ayunis design-system primitives, reusable blocks, theme
tokens, and the shadcn configuration. Application and domain components remain
in `ayunis-core-frontend`.

## Usage

```tsx
import { Button } from '@ayunis/ui/components/button';
```

The frontend imports `@ayunis/ui/styles.css` once from its main stylesheet.

## Pagination

Import `PaginationControls` from `@ayunis/ui/blocks/pagination`. Pass
`currentPage` (starting at 1), `totalPages`, and translated `labels` for
`navigation`, `previous`, and `next`. Use `onPageChange` for buttons or
`renderLink(page, children)` for links. The caller owns page state, search
parameters, and data fetching.

Pass `compact` for smaller controls with icon-only arrows in sidebars and task
panes. The translated arrow labels remain available to screen readers. By
default the labels stay visible at every width.

## Adding shadcn components

Run the shadcn CLI from this package so generated primitives remain inside the
design-system boundary:

```bash
pnpm dlx shadcn@latest add button
```

Components generated into `src/components` are exported automatically.

## Storybook

From the repository root, run Storybook in the background with:

```bash
./storybook up
./storybook status
./storybook logs
./storybook down
```

It also shows the stories of `packages/chat`.

Use `STORYBOOK_PORT=<port>` to override the default port (`6006`).

## Validation

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm deps:check
pnpm storybook:build
```
