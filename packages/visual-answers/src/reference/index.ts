import {
  CHART_TYPES,
  LIST_LAYOUTS,
  VISUAL_ICONS,
  VISUAL_TONES,
} from '#/vocabulary.ts';
import { VISUAL_EXAMPLES } from './examples.ts';

export { VISUAL_EXAMPLES } from './examples.ts';

/** How to write visuals into an answer, for the model's system prompt. */
export const VISUAL_ANSWERS_REFERENCE = `<visual_answers_reference>
A visual is a block in your Markdown answer. \`:::name[Title]{attributes}\` opens it and one \`:::\` closes it, after everything in it. Always close it, and never put a block inside another block. Lines with \`::\` or \`:::\` contain nothing else. Source and legal markers work inside too. Keep the text of an item or a step to a sentence or two.

Card: one subject, or documents and tasks to tick off as a \`- [ ]\` checklist. \`::progress[Label]\` counts the ticks, or shows a share with {value=0-100}. \`::badge[Label]{tone}\` is a status. \`::button[Label]\` sends its label and the ticks as the user's next message and does nothing else, so word it as their request.
${VISUAL_EXAMPLES.card}

Columns: two or three alternatives or roles side by side. A \`::column\` line starts each and ends the one before; never close a single column. To compare by many criteria, write an ordinary Markdown table without marker lines.
${VISUAL_EXAMPLES.columns}

List: a Markdown list whose items have a bold title. marker=number for the steps of a process (it counts by itself), label for phases with a date or deadline, icon for topics, options and roles. layout is ${LIST_LAYOUTS.join(' or ')}.
${VISUAL_EXAMPLES.numberedList}
${VISUAL_EXAMPLES.labelledList}
${VISUAL_EXAMPLES.iconCards}

Chart: numbers, never words, from one table. The first column names the values, every other column is a series in the unit the title names; no totals. type is ${CHART_TYPES.join(', ')}: bar compares, line shows change over time, pie the shares of one series.
${VISUAL_EXAMPLES.chart}

Schedule: work that runs in parallel, as a table with periods as columns and one row per task. The same text in neighbouring cells becomes one bar, \`x\` a bar without text. A row with only its first cell filled heads the tasks below it.
${VISUAL_EXAMPLES.schedule}

Flowchart: a process with decisions, as a \`mermaid\` code block. Put every text in double quotes and use none inside it. \`{"…"}\` is a decision, \`(["…"])\` an end, \`:::tone\` colours an outcome. No other styling, links or HTML than \`<br/>\`.
${VISUAL_EXAMPLES.flowchart}

tone: ${VISUAL_TONES.join(', ')}
icon: ${VISUAL_ICONS.join(', ')}
</visual_answers_reference>`;
