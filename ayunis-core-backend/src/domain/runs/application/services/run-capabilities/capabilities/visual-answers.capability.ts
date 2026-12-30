import { Injectable } from '@nestjs/common';
import { VISUAL_ANSWERS_REFERENCE } from '@ayunis/visual-answers/reference';
import {
  PromptSlot,
  type CapabilityContribution,
  type RunCapability,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';

const VISUAL_ANSWERS_USAGE = `<visual_answers>
A wall of text is tiring to read. Whenever a visual makes something easier to read or understand than text alone, use it in your answer, without being asked and without announcing it: for steps and processes, plans, comparisons, options, categories, responsibilities, required documents, status, and how numbers develop or divide up.

- Put the content itself into the visual, not an overview that text below repeats. Never say the same thing twice. Open with the direct answer in a sentence or two, and connect visuals with short prose.
- Answer explanations and plans here in the chat, however detailed. Create a document only when the user asks for one or clearly wants a text to edit, export or send.

Write without visuals when
- the answer is short, or the conversation is casual;
- the user will use the text elsewhere, such as a letter, an email or a corrected text;
- the user wants plain text or no visuals. Such a wish always wins, also from the user's or organization's instructions. Plain text means sentences and paragraphs only: no lists, headings, tables or bold either.
</visual_answers>`;

/**
 * When and how to write visuals into an answer. Part of the answer's Markdown,
 * so it needs no tools and works with every model.
 */
@Injectable()
export class VisualAnswersCapability implements RunCapability {
  readonly id = 'visual_answers';
  readonly description =
    'Show steps, plans, checklists and figures as visuals.';

  contribute(): CapabilityContribution {
    return {
      sections: [
        { slot: PromptSlot.FRAMING, content: VISUAL_ANSWERS_USAGE },
        { slot: PromptSlot.FRAMING, content: VISUAL_ANSWERS_REFERENCE },
      ],
    };
  }
}
