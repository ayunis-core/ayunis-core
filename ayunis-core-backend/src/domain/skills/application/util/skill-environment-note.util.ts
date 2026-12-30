/**
 * What activating a skill tells the model about the remote environment the
 * skill works with, when the chat doesn't use that environment yet.
 * `requestable` names it by its catalog key, so the model can pass it to
 * `request_environment` exactly as that tool offers it.
 */
export type SkillEnvironmentRequirement =
  | { status: 'requestable'; key: string }
  | { status: 'offline'; name: string }
  | { status: 'not_accessible' }
  | { status: 'other_attached' };

export function renderSkillEnvironmentNote(
  requirement: SkillEnvironmentRequirement,
): string {
  return `<skill_remote_environment>
${noteText(requirement)}
</skill_remote_environment>`;
}

function noteText(requirement: SkillEnvironmentRequirement): string {
  switch (requirement.status) {
    case 'requestable': {
      const key = JSON.stringify(requirement.key);
      return `This skill works with the remote environment ${key}, which this chat does not use yet. Before you follow the skill's instructions, call request_environment with the name ${key}; the user then allows or declines it. If they decline, follow the instructions as far as you can without it.`;
    }
    case 'offline':
      return `This skill works with the remote environment ${JSON.stringify(requirement.name)}, which is offline right now, so you cannot request it. Follow the instructions as far as you can without it, and tell the user that the environment is offline.`;
    case 'not_accessible':
      return `This skill works with a remote environment the user may not use, so you cannot request it in this chat. Follow the instructions as far as you can without it, and tell the user that the skill's remote environment is not available to them.`;
    case 'other_attached':
      return `This skill works with a different remote environment than the one this chat uses, and a chat can use only one. Follow the instructions as far as you can without the skill's environment, and tell the user that it needs a new chat.`;
  }
}
