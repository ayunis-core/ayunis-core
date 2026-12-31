import type { ResourceOwnerRef } from 'src/domain/ownership/domain/resource-owner';
import {
  AbstractCollectiveKnowledgeBase,
  type CollectiveKnowledgeBaseParams,
} from './collective-knowledge-base.entity';

/** Owned by the organization it belongs to (`orgId`). */
export class OrgKnowledgeBase extends AbstractCollectiveKnowledgeBase {
  constructor(params: CollectiveKnowledgeBaseParams) {
    super(params);
  }

  get owner(): ResourceOwnerRef {
    return { type: 'org', orgId: this.orgId };
  }
}
