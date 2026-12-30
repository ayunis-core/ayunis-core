import {
  CHART_TYPES,
  LIST_LAYOUTS,
  LIST_MARKERS,
  VISUAL_ICONS,
  VISUAL_TONES,
} from '#/vocabulary.ts';
import { VISUAL_EXAMPLES } from './examples.ts';

export { VISUAL_EXAMPLES } from './examples.ts';

/** How to write visuals into an answer, for the model's system prompt. */
export const VISUAL_ANSWERS_REFERENCE = `<visual_answers_reference>
Visuals are blocks in your Markdown answer. A block opens with \`:::name[Title]{attributes}\` and closes with \`:::\`. Every line that starts with \`::\` or \`:::\` stands alone on its line, never inside a sentence, a list item or a table. Never put a block inside another block.

- \`:::card[Title]{icon tone}\`: one subject, with any Markdown inside. \`- [x]\` and \`- [ ]\` lines make a checklist the user can tick.
- \`:::columns\`: two or three things side by side; each starts with \`::column[Title]{icon tone}\`.
- \`:::list[Title]{marker layout}\`: steps, phases, options or contacts, one Markdown list item each: the bold start is its title, the rest its text. marker is ${LIST_MARKERS.join(', ')}: icon takes \`{icon=name}\` at the start of the item, label takes the text before the bold title, number counts. layout is ${LIST_LAYOUTS.join(' or ')}.
- \`:::chart[Title]{type}\`: figures, from one Markdown table inside: the first column names the values, every other column is a series of plain numbers, all in the unit the title names, without a total row. type is ${CHART_TYPES.join(', ')}: bar compares, line shows change over time, pie shows the shares of one series. A sentence after the table says what the figures mean.
- \`::badge[Label]{tone}\`: a status.
- \`::progress[Label]{value=0-100}\`: a share in percent. Without value, it counts the ticked items of the checklist in its card.
- \`::button[Label]\`: at the end of a card, sends its label as the user's next message, with the ticked and open items of the card's checklist. Write it as the user's request, such as "Antrag prüfen"; it only sends the message.

- \`:::schedule[Title]\`: who or what happens when, from one Markdown table inside: periods as columns, one row per task, and what happens in the cell. The same text in neighbouring cells becomes one bar; \`x\` draws a bar without text; other cells stay empty. A row with only its first cell filled is the heading of the tasks below it.
- A \`mermaid\` code block with a \`flowchart\`: processes with decisions or branches. Put every text in double quotes, with \`<br/>\` between a step's title and one short line about it. \`{"…"}\` is a decision, \`(["…"])\` an end. \`:::tone\` after a step colours it; colour only outcomes. Use no other styling, links or HTML. A process without branches is a list.

Titles and labels go in the brackets and may hold inline Markdown and source markers. Attributes take only these values:
- tone: ${VISUAL_TONES.join(', ')}
- icon: ${VISUAL_ICONS.join(', ')}

${Object.values(VISUAL_EXAMPLES).join('\n\n')}
</visual_answers_reference>`;
