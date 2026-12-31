import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import type { Model } from './model.entity';
import type { LanguageModel } from './models/language.model';
import type { EmbeddingModel } from './models/embedding.model';
import type { ImageGenerationModel } from './models/image-generation.model';
import { PermittedModelScope } from './value-objects/permitted-model-scope.enum';

export class PermittedModel {
  public readonly id: UUID;
  public readonly model: Model;
  public readonly orgId: UUID;
  public readonly isDefault: boolean;
  public readonly anonymousOnly: boolean;
  public readonly memoryAccess: boolean;
  public readonly chatHistoryAccess: boolean;
  public readonly scope: PermittedModelScope;
  public readonly scopeId: UUID | null;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(params: {
    id?: UUID;
    model: Model;
    orgId: UUID;
    isDefault?: boolean;
    anonymousOnly?: boolean;
    memoryAccess?: boolean;
    chatHistoryAccess?: boolean;
    scope?: PermittedModelScope;
    scopeId?: UUID | null;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.model = params.model;
    this.orgId = params.orgId;
    this.isDefault = params.isDefault ?? false;
    this.anonymousOnly = params.anonymousOnly ?? false;
    this.memoryAccess = params.memoryAccess ?? false;
    this.chatHistoryAccess = params.chatHistoryAccess ?? false;
    this.scope = params.scope ?? PermittedModelScope.ORG;
    this.scopeId = params.scopeId ?? null;

    if (this.scope === PermittedModelScope.TEAM && this.scopeId === null) {
      throw new Error('scopeId is required when scope is TEAM');
    }
    if (this.scope === PermittedModelScope.ORG && this.scopeId !== null) {
      throw new Error('scopeId must be null when scope is ORG');
    }

    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }
}

/**
 * Whether runs on this model may use the user's memory: the grant allows it
 * and the model is not forced into anonymous mode, because anonymous runs
 * never get personal context.
 */
export function isMemoryAvailable(permit: PermittedModel): boolean {
  return permit.memoryAccess && !permit.anonymousOnly;
}

/**
 * Whether a chat is treated as anonymous: it was started that way, or the
 * current grant of its model is anonymous-only. Fails closed without a grant.
 */
export function isEffectivelyAnonymous(
  chatIsAnonymous: boolean,
  permit: PermittedModel | undefined,
): boolean {
  return chatIsAnonymous || (permit?.anonymousOnly ?? true);
}

export class PermittedLanguageModel extends PermittedModel {
  public readonly model: LanguageModel;
  constructor(params: {
    id?: UUID;
    model: LanguageModel;
    orgId: UUID;
    isDefault?: boolean;
    anonymousOnly?: boolean;
    memoryAccess?: boolean;
    chatHistoryAccess?: boolean;
    scope?: PermittedModelScope;
    scopeId?: UUID | null;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    super(params);
    this.model = params.model;
  }

  canBeOrgDefault(): boolean {
    return this.scope === PermittedModelScope.ORG && !this.model.isArchived;
  }

  canBeTeamDefault(teamId: UUID): boolean {
    return this.scopeId === teamId && !this.model.isArchived;
  }

  /**
   * Summaries are org-wide, and transcripts are not anonymized, so an
   * anonymous-only model must not receive them.
   */
  canSummarizeRecordings(): boolean {
    return this.canBeOrgDefault() && !this.anonymousOnly;
  }
}

export class PermittedEmbeddingModel extends PermittedModel {
  public readonly model: EmbeddingModel;
  constructor(params: {
    id?: UUID;
    model: EmbeddingModel;
    orgId: UUID;
    isDefault?: boolean;
    anonymousOnly?: boolean;
    memoryAccess?: boolean;
    chatHistoryAccess?: boolean;
    scope?: PermittedModelScope;
    scopeId?: UUID | null;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    super(params);
    this.model = params.model;
  }
}

export class PermittedImageGenerationModel extends PermittedModel {
  public readonly model: ImageGenerationModel;
  constructor(params: {
    id?: UUID;
    model: ImageGenerationModel;
    orgId: UUID;
    isDefault?: boolean;
    anonymousOnly?: boolean;
    memoryAccess?: boolean;
    chatHistoryAccess?: boolean;
    scope?: PermittedModelScope;
    scopeId?: UUID | null;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    super(params);
    this.model = params.model;
  }
}
