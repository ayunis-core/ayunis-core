/**
 * The last user message of a compaction call. The chat's own instructions
 * stay the system prompt, so the request shares the chat's cached prefix and
 * keeps its rules, such as copying anonymization placeholders verbatim.
 */
export const CONVERSATION_SUMMARY_PROMPT = `Summarize the conversation so far so that you can continue it from the summary alone. The summary replaces these messages; you will not see them again.

Write the summary in the language of the conversation and keep everything needed to continue:
- the user's standing instructions, preferences and constraints;
- decisions taken and their reasons;
- key facts, figures, names and dates the conversation relies on;
- open tasks, questions and next steps;
- the files, documents, artifacts, sources and tools used, with their names or IDs and what of their content or results still matters.

If the conversation begins with an earlier summary, carry its content over into the new one.
Copy placeholders of the form {{pii:…}} exactly as they appear.
Do not call any tools. Answer with the summary only, without an introduction or closing remarks.`;
