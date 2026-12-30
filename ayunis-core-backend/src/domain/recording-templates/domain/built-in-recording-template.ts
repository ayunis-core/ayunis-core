import type { UUID } from 'crypto';
import { BuiltInRecordingTemplateReadOnlyError } from './recording-templates.errors';

/** Reserved for the built-in template, which is not stored. */
export const BUILT_IN_RECORDING_TEMPLATE_ID: UUID =
  '00000000-0000-0000-0000-000000000000';

/**
 * The template everyone can read and copy and nobody can change. Its text is
 * English, the language the minutes are generated with; the UI shows it in the
 * user's language.
 */
export class BuiltInRecordingTemplate {
  readonly id = BUILT_IN_RECORDING_TEMPLATE_ID;
  readonly name = 'Standard minutes';
  readonly instructions = `Write the minutes in Markdown with exactly these sections, in this order, each as a level-2 heading:
1. Subject: the purpose of the meeting in one or two sentences.
2. Participants: every speaker, each with the role the transcript gives them, if any.
3. Topics discussed: the topics in the order they came up, each with its essential points.
4. Decisions: every decision taken, with the result of a vote when it is stated.
5. Action items: every task, with the person responsible when stated and the due date when mentioned.
6. Open points: questions left unresolved or postponed.

When a section has no content, say so in one short sentence instead of leaving it out.`;
}

export const BUILT_IN_RECORDING_TEMPLATE = new BuiltInRecordingTemplate();

/** Applies to changing and deleting; everyone may read and copy the built-in template. */
export function assertEditableTemplate(templateId: UUID): void {
  if (templateId === BUILT_IN_RECORDING_TEMPLATE_ID) {
    throw new BuiltInRecordingTemplateReadOnlyError();
  }
}
