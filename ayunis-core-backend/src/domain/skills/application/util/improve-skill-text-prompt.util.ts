import type { ImproveSkillTextCommand } from 'src/domain/skills/application/use-cases/improve-skill-text/improve-skill-text.command';
import { SkillTextField } from 'src/domain/skills/application/use-cases/improve-skill-text/improve-skill-text.command';

const TRIGGER_GUIDANCE = `You are rewriting the TRIGGER of a skill. The trigger decides when the assistant reaches for this skill, so it has to describe recognisable situations, not the skill's value.
- Name the concrete situations, topics and words that should activate it.
- Replace vague phrases such as "whenever relevant" or "if needed" with what actually happens in those moments.
- Derive the situations from the instructions when the trigger itself is thin.
- One or two sentences, no bullet points, no marketing.`;

const INSTRUCTIONS_GUIDANCE = `You are rewriting the INSTRUCTIONS of a skill. They tell the assistant how to behave once the skill is active, and they are the substantial part of a skill: a usable set runs roughly 150 to 400 words, far longer than the trigger.
- Keep every rule, exception and piece of domain knowledge the author wrote down.
- Clarify how to carry out the existing task: role, workflow, tone, answer layout and questions needed to fill gaps. These additions may explain execution, but must not change the author’s scope, permissions or obligations.
- Group it into short sections so it stays scannable later: each section starts with a plain heading line ending in a colon, followed by bullets starting with "- ".
- When the author was brief, expand on how to work — never on what is true. Do not add rules, legal facts, deadlines, required documents or figures the author did not write.
- Do not introduce new prohibitions or disclaimers (for example, "do not give legal advice") unless the author explicitly included them. Preserve the author’s exact restrictions; do not weaken "never invent deadlines" into "do not invent deadlines you do not know".`;

export function buildImproveSkillTextPrompt(
  command: ImproveSkillTextCommand,
): string {
  const guidance =
    command.field === SkillTextField.INSTRUCTIONS
      ? INSTRUCTIONS_GUIDANCE
      : TRIGGER_GUIDANCE;

  return `${guidance}

The other text of the skill is context, not material to copy: the trigger says when the skill applies, the instructions say how to work. Do not repeat in one what the other already says.

When the author’s text has an identifiable language, write in that language, even if it differs from the UI language. Random characters, gibberish, numbers and punctuation are not evidence of English. If the language cannot be confidently determined, write in ${command.language === 'de' ? 'German' : 'English'}, the user's current UI language. Keep their voice and their level of formality — this stays their skill. Return only the rewritten text as plain text, without quotes, labels or any explanation. It is shown in a plain text field, so do not use Markdown: no #, no ** or __, no --- separators.

Skill name: ${command.name?.trim() || '(not given yet)'}

Trigger as written by the author:
${command.trigger.trim() || '(empty)'}

Instructions as written by the author:
${command.instructions.trim() || '(empty)'}`;
}
