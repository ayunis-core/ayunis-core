# Visual answers

`@ayunis/visual-answers` owns the visuals an assistant's answer can contain:
their syntax in the answer's Markdown, how it is parsed, and how the model
learns it. `packages/chat` draws them.

```text
:::card[Wohngeldantrag]{icon=file-text}
::badge[Unterlagen fehlen]{tone=warning}
::progress[Vollständigkeit]
- [x] Einkommensnachweis
- [ ] Mietvertrag
::button[Antrag prüfen]
:::
```

- `.` is `remarkVisuals`, the remark plugin that turns visuals into the
  elements of `src/elements.ts`. Titles, labels and content stay Markdown
  nodes, so plugins that run after it (PII tokens, citations, links) reach
  them. `withoutUnfinishedMarker` prepares the text before parsing: it holds
  back a marker line that has only begun.
- `./reference` is `VISUAL_ANSWERS_REFERENCE`, the syntax with one example per
  kind for the model's prompt. tsup builds it without dependencies, so the
  backend can load it. A test parses every example, and its icons, tones,
  markers and layouts come from `src/vocabulary.ts`, which the parser uses.

## Rules

- **Blocks only.** `micromark-extension-directive` also has an inline syntax,
  which would read "Mitarbeiter:innen" and "10:30 Uhr" as directives; only its
  `flow` part is registered.
- **No nesting.** The first `:::` closes the outer block. Columns are
  separated by `::column` lines instead. If a model nests anyway, all content
  still shows.
- **Attributes hold fixed values only** (icon, tone, layout, marker,
  percentage). Unknown values count as absent. Anything a person reads is a
  title, a label or content.
- **A checklist belongs to its card, column or list**, which carries how many
  items it has and how many are ticked (`tasks`, `tasksDone`). A `progress`
  without a value and the buttons in the same one follow it.
- **Unknown kinds** show their title and content as Markdown; a line such as
  `::before` stays as written.
- **While streaming** (`{ streaming: true }`), a visual without its closing
  line shows its finished parts (whole blocks, whole list items) and a
  `visual-skeleton` at the end. Without the option it shows all it has.

## Adding a kind

1. A `BuildVisual` in `src/kinds/`, registered in `src/kinds/index.ts` as a
   container (`:::name`) or a leaf (`::name`). `pending` says whether its
   closing line is still missing; `render` converts the blocks inside it.
2. Its elements with their props in `src/elements.ts`, and a component for
   each in `packages/chat/src/shared/ui/visuals`, registered in its
   `index.ts`; the type check names the missing ones.
3. An example in `src/reference/examples.ts` and its line in
   `src/reference/index.ts`.
