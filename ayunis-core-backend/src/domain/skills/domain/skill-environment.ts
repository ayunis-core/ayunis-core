import type { UUID } from 'crypto';
import { requestableEnvironmentKey } from 'src/domain/tools/domain/tools/request-environment-tool.entity';

/** Whether the signed-in user may use an environment now. */
export type SkillEnvironmentAvailability =
  | { status: 'disabled' | 'not_accessible' }
  | {
      status: 'offline' | 'online';
      environment: { id: UUID; name: string };
    };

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

/**
 * `null` when there is nothing to tell: remote environments are off, or the
 * chat already uses the skill's environment.
 */
export function environmentRequirement(
  requiredEnvironmentId: UUID,
  chatEnvironmentId: UUID | null,
  availability: SkillEnvironmentAvailability,
): SkillEnvironmentRequirement | null {
  if (availability.status === 'disabled') return null;
  if (chatEnvironmentId === requiredEnvironmentId) return null;
  if (chatEnvironmentId) return { status: 'other_attached' };
  switch (availability.status) {
    case 'not_accessible':
      return { status: 'not_accessible' };
    case 'offline':
      return { status: 'offline', name: availability.environment.name };
    case 'online': {
      const { name, id } = availability.environment;
      return {
        status: 'requestable',
        key: requestableEnvironmentKey(name, id),
      };
    }
  }
}
