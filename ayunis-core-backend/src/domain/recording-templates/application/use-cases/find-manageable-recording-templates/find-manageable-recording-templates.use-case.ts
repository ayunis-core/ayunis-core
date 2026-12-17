import { Injectable, Logger } from '@nestjs/common';
import { getUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { FeatureFlag } from 'src/config/feature-flag';
import { RecordingTemplateRepository } from 'src/domain/recording-templates/application/ports/recording-template.repository.port';
import { UnexpectedRecordingTemplateError } from 'src/domain/recording-templates/application/recording-templates.errors';
import { RecordingTemplateAccessService } from 'src/domain/recording-templates/application/services/recording-template-access.service';
import { OrgRecordingTemplate } from 'src/domain/recording-templates/domain/org-recording-template.entity';
import { PersonalRecordingTemplate } from 'src/domain/recording-templates/domain/personal-recording-template.entity';
import type { RecordingTemplate } from 'src/domain/recording-templates/domain/recording-template';
import { TeamRecordingTemplate } from 'src/domain/recording-templates/domain/team-recording-template.entity';
import { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import { HasPermissionQuery } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.query';
import { HasPermissionUseCase } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.use-case';
import { Permission } from 'src/iam/permissions/domain/value-objects/permission.enum';
import type { ReadableCollectiveOwners } from 'src/iam/teams/application/models/collective-owner.model';
import { ListReadableCollectiveOwnersUseCase } from 'src/iam/teams/application/use-cases/list-readable-collective-owners/list-readable-collective-owners.use-case';

/**
 * The user's own templates and the team and organization templates they may
 * manage, for callers outside the template endpoints (the chat's template
 * cards). Returns null where those endpoints would refuse the user: no user,
 * meetings off for the organization, or no `manage_recordings`. Workspace
 * templates are left out.
 */
@Injectable()
export class FindManageableRecordingTemplatesUseCase {
  private readonly logger = new Logger(
    FindManageableRecordingTemplatesUseCase.name,
  );

  constructor(
    private readonly repository: RecordingTemplateRepository,
    private readonly access: RecordingTemplateAccessService,
    private readonly listReadableOwners: ListReadableCollectiveOwnersUseCase,
    private readonly resolveFeatureFlags: ResolveFeatureFlagsUseCase,
    private readonly hasPermission: HasPermissionUseCase,
    private readonly context: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingTemplateError)
  async execute(): Promise<RecordingTemplate[] | null> {
    const user = getUserContext(this.context);
    if (!user) return null;
    const [flags, permitted] = await Promise.all([
      this.resolveFeatureFlags.execute(
        new ResolveFeatureFlagsQuery(user.orgId),
      ),
      this.hasPermission.execute(
        new HasPermissionQuery(
          user.orgId,
          user.role,
          Permission.MANAGE_RECORDINGS,
        ),
      ),
    ]);
    if (!flags[FeatureFlag.Recordings].enabled || !permitted) return null;
    this.logger.log('Listing manageable recording templates');

    const owners = await this.listReadableOwners.execute();
    const [templates, manageable] = await Promise.all([
      this.repository.findAllReadable(user.userId, owners),
      this.manageableOwners(owners),
    ]);
    return templates.filter(
      (template) =>
        (template instanceof PersonalRecordingTemplate &&
          template.userId === user.userId) ||
        (template instanceof TeamRecordingTemplate &&
          manageable.teamIds.has(template.teamId)) ||
        (template instanceof OrgRecordingTemplate && manageable.org),
    );
  }

  private async manageableOwners(owners: ReadableCollectiveOwners) {
    const [org, ...teams] = await Promise.all([
      this.access.canManageCollective({ type: 'org', orgId: owners.orgId }),
      ...owners.teamIds.map((teamId) =>
        this.access.canManageCollective({ type: 'team', teamId }),
      ),
    ]);
    return {
      org,
      teamIds: new Set(owners.teamIds.filter((_, index) => teams[index])),
    };
  }
}
