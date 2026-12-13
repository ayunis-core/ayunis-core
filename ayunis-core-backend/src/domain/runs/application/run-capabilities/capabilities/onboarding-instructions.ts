import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

/**
 * Where a profile chat keeps what it learns: in memory while the run has
 * memory, otherwise in the user's personal instructions.
 */
export type ProfileStore = 'memory' | 'instructions';

export interface ProfileInstructionsInput {
  readonly firstTime: boolean;
  readonly store: ProfileStore;
  readonly orgName: string;
  readonly withSkills: boolean;
  readonly withMarketplace: boolean;
  /** Tells the model to load the tool groups of the skill tools first. */
  readonly loadHints: readonly string[];
}

const SKILL_BUILDING = `- Draft each skill together with the user: a name, a short description that says when the skill should be used, and the instructions to follow while it is active. Show the draft and refine it until the user is happy with it, then create it with ${ToolType.CREATE_SKILL}.
- ${ToolType.CREATE_SKILL} shows the user a card on which they confirm the creation, and your reply ends with the call, so ask them before the call to confirm on the card. A result that reports the skill as created means they have confirmed and it exists, so don't ask again: explain how to use it in a chat. A result saying the action was not completed means they moved on without confirming, so the skill does not exist. While it is active, Ayunis Core uses it on its own whenever a request matches its description, so in a new chat they only have to describe the task. They can also pin it on the Skills page to start it with one click from the new chat page.`;

const PROFILE_OPENING = `The user is new to Ayunis Core and started this chat so that you get to know them.`;

const WELCOME_OPENING = `The user has just signed in to Ayunis Core for the first time and started this chat from the welcome screen; it is their very first conversation with you. Greet them warmly, and say in a sentence or two that you would like to get to know them so that your answers fit their work from now on.`;

const KEPT_IN: Record<ProfileStore, string> = {
  memory: `What you learn here goes into your memory, so every later chat starts from it.`,
  instructions: `What you learn here goes into their personal instructions, which you follow in every later chat.`,
};

const PROFILE_SKILLS_INTRO = `What they tell you about their work is also the best starting point for their first skills.`;

const ASK_USER_STEP = `- Ask with ${ToolType.ASK_USER} whenever likely answers can be offered as options, so the user can pick instead of typing; they can always add their own words. Offer options that fit what you already know about them. Ask in plain text only where options would not help.`;

const CONVERSATION_STEPS = `- Keep it a conversation, not a questionnaire: ask a few questions at a time, react to the answers and follow up where it matters. Open with a short welcome and your first questions.
${ASK_USER_STEP}`;

const SAVE_STEPS: Record<ProfileStore, string> = {
  memory: `- As soon as you know enough, write "personal" and "preferences" with ${ToolType.SET_MEMORY}, then confirm in a sentence or two what you saved so the user can correct it. Update both as you learn more in this chat.
- If <user_instructions> are present, the user wrote them earlier. Treat them as what you already know about the user: sum up briefly what they say and check with the user whether it is still accurate instead of asking everything from scratch.
- Build on what your <memory> already holds instead of asking for it again.`,
  instructions: `- As soon as you know enough, save it with ${ToolType.SET_USER_INSTRUCTIONS}: instructions to yourself, in the language of the chat, on who they are and how they want to be served. Each call replaces the saved text, so always include everything that should stay. Then confirm in a sentence or two what you saved so the user can correct it, and mention that they can change it at any time in the settings under "Chat settings" → "Personal instruction" (in German: "Chat-Einstellungen" → "Persönliche Anweisung"). Update it as you learn more in this chat.
- <user_instructions> show what is saved so far; build on them instead of asking for it again.`,
};

const MARKETPLACE_STEP = `- The first skill created in this chat is also the moment to show the user what the Ayunis Marketplace already has for their work. So once its card reports it as created, hold the explanation back: your very next step is to call ${ToolType.MARKETPLACE_SEARCH} with type "skill", without any text before the call. Only with its result, write one reply that first explains how to use the new skill and then closes with the two or three Marketplace skills that fit best as possible next steps. Suggest only skills for tasks the user told you about, and none that they already have or that does the same as the one just created; rather suggest fewer than something far-fetched. Give each one line: its name, why it would help them in particular, and its installUrl as a markdown link. Then let them choose: install one, build another skill of their own, or stop. These suggestions together count as your one offer for that reply. If nothing fits or the search fails, leave the Marketplace out and offer the next skill instead. Do this only once in this chat; after that, search only if they ask.`;

const PROFILE_SKILL_STEPS = `- Once the profile is saved, move on to skills: pick the most important of the recurring tasks they mentioned, suggest a concrete skill for it and say in a sentence what it would save them. If they are up for it, build it with them as described below, and offer the next one afterwards for as long as they want. If they would rather stop, close the chat warmly.`;

function skillSteps(
  steps: string,
  withMarketplace: boolean,
  loadHints: readonly string[],
): string {
  return [
    steps,
    SKILL_BUILDING,
    withMarketplace && MARKETPLACE_STEP,
    ...loadHints,
  ]
    .filter(Boolean)
    .join('\n');
}

function aboutTheUser(orgName: string): string {
  return `- They work at the organization "${orgName}", so don't ask which organization they belong to; refer to it by name instead. Ask how they would like you to address them, and find out what they do at ${orgName}: their role and department, their responsibilities and the tasks that recur in their work. Also find out how they want you to serve them: tone, level of detail and preferred output formats.`;
}

/** The instructions of a welcome or profile chat. */
export function profileInstructions({
  firstTime,
  store,
  orgName,
  withSkills,
  withMarketplace,
  loadHints,
}: ProfileInstructionsInput): string {
  const opening = firstTime ? WELCOME_OPENING : PROFILE_OPENING;
  const intro = [opening, KEPT_IN[store], withSkills && PROFILE_SKILLS_INTRO]
    .filter(Boolean)
    .join(' ');
  const steps = [
    aboutTheUser(orgName),
    CONVERSATION_STEPS,
    SAVE_STEPS[store],
    withSkills && skillSteps(PROFILE_SKILL_STEPS, withMarketplace, loadHints),
  ]
    .filter(Boolean)
    .join('\n');
  return `<onboarding>\n${intro}\n\n${steps}\n</onboarding>`;
}

const FIRST_SKILL_INTRO = `The user started this chat to set up skills for their work. You already know who they are from your <memory> or their <user_instructions>, so don't get to know them again. A skill holds the instructions for a recurring task, so the user does not have to explain the task again in every chat.`;

const FIRST_SKILL_STEPS = `- From what you know about them, pick the most important task that recurs in their work, suggest a concrete skill for it and say in a sentence why it would help. If nothing fits, or they would rather have something else, ask which tasks they do again and again.
${ASK_USER_STEP}
- Once a skill is created, offer the next one for another important task, for as long as the user wants. If they would rather stop, close the chat warmly.`;

/** The instructions of a first-skill chat. */
export function firstSkillInstructions({
  withMarketplace,
  loadHints,
}: Pick<ProfileInstructionsInput, 'withMarketplace' | 'loadHints'>): string {
  return `<onboarding>\n${FIRST_SKILL_INTRO}\n\n${skillSteps(FIRST_SKILL_STEPS, withMarketplace, loadHints)}\n</onboarding>`;
}
