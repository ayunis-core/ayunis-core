import type { UUID } from 'crypto';

/** The given users' notifications about one knowledge base. */
export class DeleteKnowledgeBaseNotificationsCommand {
  readonly knowledgeBaseId: UUID;
  readonly userIds: UUID[];

  constructor(params: { knowledgeBaseId: UUID; userIds: UUID[] }) {
    this.knowledgeBaseId = params.knowledgeBaseId;
    this.userIds = params.userIds;
  }
}
