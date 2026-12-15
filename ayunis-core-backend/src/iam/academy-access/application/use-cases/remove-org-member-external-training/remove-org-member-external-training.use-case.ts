import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { RemoveExternalTrainingCommand } from 'src/domain/academy/application/use-cases/remove-external-training/remove-external-training.command';
import { RemoveExternalTrainingUseCase } from 'src/domain/academy/application/use-cases/remove-external-training/remove-external-training.use-case';
import { UnexpectedAcademyAccessError } from 'src/iam/academy-access/application/academy-access.errors';
import { OrgMemberResolver } from 'src/iam/academy-access/application/services/org-member-resolver.service';
import { RemoveOrgMemberExternalTrainingCommand } from './remove-org-member-external-training.command';

/** Removes a member's external training for an admin of the same org. */
@Injectable()
export class RemoveOrgMemberExternalTrainingUseCase {
  private readonly logger = new Logger(
    RemoveOrgMemberExternalTrainingUseCase.name,
  );

  constructor(
    private readonly orgMemberResolver: OrgMemberResolver,
    private readonly removeExternalTrainingUseCase: RemoveExternalTrainingUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedAcademyAccessError)
  async execute(
    command: RemoveOrgMemberExternalTrainingCommand,
  ): Promise<void> {
    this.logger.log(
      { orgId: command.orgId, userId: command.userId },
      'Removing org member external training',
    );
    const member = await this.orgMemberResolver.requireMember(command);
    await this.removeExternalTrainingUseCase.execute(
      new RemoveExternalTrainingCommand({ userId: member.id }),
    );
  }
}
