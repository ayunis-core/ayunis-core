import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import type { UUID } from 'crypto';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  KnowledgeBaseNotFoundError,
  KnowledgeBaseOwnerChangeNotAllowedError,
  UnexpectedKnowledgeBaseError,
} from 'src/domain/knowledge-bases/application/knowledge-bases.errors';
import { KnowledgeBaseRepository } from 'src/domain/knowledge-bases/application/ports/knowledge-base.repository.port';
import { KnowledgeBaseOwnerChangeService } from 'src/domain/knowledge-bases/application/services/knowledge-base-owner-change.service';
import { KnowledgeBaseAccessService } from 'src/domain/knowledge-bases/application/services/knowledge-base-access.service';
import { KnowledgeBaseMadeAvailableNotifier } from 'src/domain/knowledge-bases/application/services/knowledge-base-made-available-notifier.service';
import { AbstractCollectiveKnowledgeBase } from 'src/domain/knowledge-bases/domain/collective-knowledge-base.entity';
import type {
  KnowledgeBase,
  NonWorkspaceKnowledgeBase,
} from 'src/domain/knowledge-bases/domain/knowledge-base';
import { OrgKnowledgeBase } from 'src/domain/knowledge-bases/domain/org-knowledge-base.entity';
import { PersonalKnowledgeBase } from 'src/domain/knowledge-bases/domain/personal-knowledge-base.entity';
import { TeamKnowledgeBase } from 'src/domain/knowledge-bases/domain/team-knowledge-base.entity';
import { DeleteKnowledgeBaseNotificationsCommand } from 'src/domain/notifications/application/use-cases/delete-knowledge-base-notifications/delete-knowledge-base-notifications.command';
import { DeleteKnowledgeBaseNotificationsUseCase } from 'src/domain/notifications/application/use-cases/delete-knowledge-base-notifications/delete-knowledge-base-notifications.use-case';
import { UnlinkKnowledgeBaseFromOtherOwnersCommand } from 'src/domain/skills/application/use-cases/unlink-knowledge-base-from-other-owners/unlink-knowledge-base-from-other-owners.command';
import { UnlinkKnowledgeBaseFromOtherOwnersUseCase } from 'src/domain/skills/application/use-cases/unlink-knowledge-base-from-other-owners/unlink-knowledge-base-from-other-owners.use-case';
import { RemoveDirectKnowledgeBaseFromThreadsCommand } from 'src/domain/threads/application/use-cases/remove-direct-knowledge-base-from-threads/remove-direct-knowledge-base-from-threads.command';
import { RemoveDirectKnowledgeBaseFromThreadsUseCase } from 'src/domain/threads/application/use-cases/remove-direct-knowledge-base-from-threads/remove-direct-knowledge-base-from-threads.use-case';
import {
  FindUserIdsOutsideAudienceQuery,
  type ResourceAudience,
} from 'src/iam/teams/application/use-cases/find-user-ids-outside-audience/find-user-ids-outside-audience.query';
import { FindUserIdsOutsideAudienceUseCase } from 'src/iam/teams/application/use-cases/find-user-ids-outside-audience/find-user-ids-outside-audience.use-case';
import { ChangeKnowledgeBaseOwnerCommand } from './change-knowledge-base-owner.command';

interface KnowledgeBaseOwnerChange {
  previous: KnowledgeBase;
  /** Null when the knowledge base already had the requested owner. */
  moved: KnowledgeBase | null;
  /** The organization's users who cannot read the moved knowledge base. */
  usersOutside: UUID[];
}

/**
 * Moves a knowledge base between the caller, a team and the organization.
 * Requires the right to manage both the current and the new owner. Links from
 * skills of other owners are removed, threads of everyone outside the new
 * owner's audience lose the knowledge base and their notifications about it
 * are deleted; everyone who could not read it before is notified.
 */
@Injectable()
export class ChangeKnowledgeBaseOwnerUseCase {
  private readonly logger = new Logger(ChangeKnowledgeBaseOwnerUseCase.name);

  constructor(
    private readonly repository: KnowledgeBaseRepository,
    private readonly access: KnowledgeBaseAccessService,
    private readonly ownerChange: KnowledgeBaseOwnerChangeService,
    private readonly unlinkSkills: UnlinkKnowledgeBaseFromOtherOwnersUseCase,
    private readonly removeFromThreads: RemoveDirectKnowledgeBaseFromThreadsUseCase,
    private readonly findUsersOutside: FindUserIdsOutsideAudienceUseCase,
    private readonly context: ContextService,
    private readonly availableNotifier: KnowledgeBaseMadeAvailableNotifier,
    private readonly deleteKnowledgeBaseNotifications: DeleteKnowledgeBaseNotificationsUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedKnowledgeBaseError)
  async execute(
    command: ChangeKnowledgeBaseOwnerCommand,
  ): Promise<KnowledgeBase> {
    this.logger.log(
      {
        knowledgeBaseId: command.knowledgeBaseId,
        ownerType: command.owner.type,
      },
      'Changing knowledge base owner',
    );
    const { previous, moved, usersOutside } = await this.changeOwner(command);
    if (!moved) return previous;
    await this.deleteNotifications(moved.id, usersOutside);
    await this.availableNotifier.notify(moved, previous);
    return moved;
  }

  // Notifications are changed after the commit: a failed statement would
  // abort the transaction and undo the move with it.
  @Transactional()
  private async changeOwner(
    command: ChangeKnowledgeBaseOwnerCommand,
  ): Promise<KnowledgeBaseOwnerChange> {
    const knowledgeBase = await this.findMovable(command.knowledgeBaseId);
    const plan = await this.ownerChange.plan(knowledgeBase, command.owner);
    if (!plan.changed) {
      return { previous: knowledgeBase, moved: null, usersOutside: [] };
    }
    await this.access.requireCreate(plan.target);

    const moved = await this.repository.save(plan.target);
    const { userId, orgId } = getRequiredUserContext(this.context);
    await this.transferStateToMover(knowledgeBase, moved, userId);
    await this.unlinkSkills.execute(
      new UnlinkKnowledgeBaseFromOtherOwnersCommand(moved),
    );
    const usersOutside = await this.findUsersOutside.execute(
      new FindUserIdsOutsideAudienceQuery(orgId, this.audienceOf(moved)),
    );
    await this.removeFromThreadsOutsideAudience(
      knowledgeBase,
      moved,
      usersOutside,
    );
    return { previous: knowledgeBase, moved, usersOutside };
  }

  // Best effort: the move is committed, and a notification that cannot be
  // deleted must not fail or undo it.
  private async deleteNotifications(
    knowledgeBaseId: UUID,
    userIds: UUID[],
  ): Promise<void> {
    try {
      await this.deleteKnowledgeBaseNotifications.execute(
        new DeleteKnowledgeBaseNotificationsCommand({
          knowledgeBaseId,
          userIds,
        }),
      );
    } catch (error) {
      this.logger.error(
        { knowledgeBaseId, users: userIds.length, err: error as Error },
        'Could not delete the knowledge base notifications of users without access',
      );
    }
  }

  private async findMovable(id: UUID): Promise<NonWorkspaceKnowledgeBase> {
    // The lock keeps a concurrent rename or activation from undoing the move.
    const knowledgeBase = await this.repository.findById(id, { lock: true });
    if (!knowledgeBase) throw new KnowledgeBaseNotFoundError(id);
    return this.access.requireMovable(knowledgeBase);
  }

  /**
   * The only per-user activation that can still count is the mover's, and
   * only when it became personal; it then takes over the former global state.
   */
  private async transferStateToMover(
    previous: KnowledgeBase,
    moved: KnowledgeBase,
    userId: UUID,
  ): Promise<void> {
    await this.repository.deactivateAllUsers(moved.id);
    if (
      previous instanceof AbstractCollectiveKnowledgeBase &&
      previous.isActive &&
      !(moved instanceof AbstractCollectiveKnowledgeBase)
    ) {
      await this.repository.activate(moved.id, userId);
    }
  }

  /** Only a team or organization knowledge base had users besides the mover. */
  private async removeFromThreadsOutsideAudience(
    previous: KnowledgeBase,
    moved: KnowledgeBase,
    userIds: UUID[],
  ): Promise<void> {
    if (!(previous instanceof AbstractCollectiveKnowledgeBase)) return;
    await this.removeFromThreads.execute(
      new RemoveDirectKnowledgeBaseFromThreadsCommand(moved.id, userIds),
    );
  }

  private audienceOf(knowledgeBase: KnowledgeBase): ResourceAudience {
    if (knowledgeBase instanceof TeamKnowledgeBase) {
      return { type: 'team', teamId: knowledgeBase.teamId };
    }
    if (knowledgeBase instanceof OrgKnowledgeBase) {
      return { type: 'org', orgId: knowledgeBase.orgId };
    }
    if (knowledgeBase instanceof PersonalKnowledgeBase) {
      return { type: 'user', userId: knowledgeBase.userId };
    }
    throw new KnowledgeBaseOwnerChangeNotAllowedError(knowledgeBase.id);
  }
}
