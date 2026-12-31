import type { UUID } from 'crypto';
import { EffectiveImageGenerationModelConflictError } from './models.errors';
import {
  PermittedLanguageModel,
  type PermittedImageGenerationModel,
} from './permitted-model.entity';

/**
 * What a member of several override teams may use: one permit per catalog
 * model, the anonymous-only grant if any, and no memory or past-chat access
 * unless every grant allows it.
 */
export function mergeTeamGrants(
  grants: PermittedLanguageModel[],
): PermittedLanguageModel[] {
  const byCatalogModelId = new Map<UUID, PermittedLanguageModel>();
  const deniesMemory = new Set<UUID>();
  const deniesChatHistory = new Set<UUID>();
  for (const grant of [...grants].sort(compareGrantPriority)) {
    if (!byCatalogModelId.has(grant.model.id)) {
      byCatalogModelId.set(grant.model.id, grant);
    }
    if (!grant.memoryAccess) deniesMemory.add(grant.model.id);
    if (!grant.chatHistoryAccess) deniesChatHistory.add(grant.model.id);
  }
  return [...byCatalogModelId.values()].map((grant) =>
    withPersonalContextAccess(grant, {
      memoryAccess: !deniesMemory.has(grant.model.id),
      chatHistoryAccess: !deniesChatHistory.has(grant.model.id),
    }),
  );
}

/**
 * The image model of a member of several override teams. Teams may grant the
 * same model, but nothing says which of two different ones to use.
 */
export function selectTeamImageModel(
  orgId: UUID,
  grants: PermittedImageGenerationModel[],
): PermittedImageGenerationModel | null {
  const modelIds = [...new Set(grants.map((grant) => grant.model.id))];
  if (modelIds.length > 1) {
    throw new EffectiveImageGenerationModelConflictError(orgId, modelIds);
  }
  return grants[0] ?? null;
}

function compareGrantPriority(
  a: PermittedLanguageModel,
  b: PermittedLanguageModel,
): number {
  const catalogOrder = a.model.id.localeCompare(b.model.id);
  if (catalogOrder !== 0) return catalogOrder;
  if (a.anonymousOnly !== b.anonymousOnly) return a.anonymousOnly ? -1 : 1;
  return a.id.localeCompare(b.id);
}

function withPersonalContextAccess(
  grant: PermittedLanguageModel,
  access: { memoryAccess: boolean; chatHistoryAccess: boolean },
): PermittedLanguageModel {
  if (
    grant.memoryAccess === access.memoryAccess &&
    grant.chatHistoryAccess === access.chatHistoryAccess
  ) {
    return grant;
  }
  return new PermittedLanguageModel({ ...grant, ...access });
}
