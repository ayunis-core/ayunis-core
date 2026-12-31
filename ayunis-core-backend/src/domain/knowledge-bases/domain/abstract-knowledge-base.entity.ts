import { randomUUID, type UUID } from 'crypto';
import {
  isSameResourceOwner,
  type ResourceOwnerRef,
} from 'src/domain/ownership/domain/resource-owner';

export interface AbstractKnowledgeBaseParams {
  id?: UUID;
  name: string;
  description?: string;
  orgId: UUID;
  createdAt?: Date;
  updatedAt?: Date;
}

export abstract class AbstractKnowledgeBase {
  id: UUID;
  name: string;
  description: string;
  orgId: UUID;
  createdAt: Date;
  updatedAt: Date;

  protected constructor(params: AbstractKnowledgeBaseParams) {
    this.id = params.id ?? randomUUID();
    this.name = params.name;
    this.description = params.description ?? '';
    this.orgId = params.orgId;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  abstract get owner(): ResourceOwnerRef;

  isOwnedBy(owner: ResourceOwnerRef): boolean {
    return isSameResourceOwner(this.owner, owner);
  }

  update(changes: { name?: string; description?: string }): void {
    this.name = changes.name ?? this.name;
    this.description = changes.description ?? this.description;
    this.updatedAt = new Date();
  }
}
