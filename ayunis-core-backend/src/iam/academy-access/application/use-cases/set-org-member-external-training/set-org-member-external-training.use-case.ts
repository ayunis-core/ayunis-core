import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { SetExternalTrainingCommand } from 'src/domain/academy/application/use-cases/set-external-training/set-external-training.command';
import { SetExternalTrainingUseCase } from 'src/domain/academy/application/use-cases/set-external-training/set-external-training.use-case';
import { UnexpectedAcademyAccessError } from 'src/iam/academy-access/application/academy-access.errors';
import { OrgMemberResolver } from 'src/iam/academy-access/application/services/org-member-resolver.service';
import { SetOrgMemberExternalTrainingCommand } from './set-org-member-external-training.command';

/** Records a member's external training for an admin of the same org. */
@Injectable()
export class SetOrgMemberExternalTrainingUseCase {
  private readonly logger = new Logger(
    SetOrgMemberExternalTrainingUseCase.name,
  );

  constructor(
    private readonly orgMemberResolver: OrgMemberResolver,
    private readonly setExternalTrainingUseCase: SetExternalTrainingUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedAcademyAccessError)
  async execute(command: SetOrgMemberExternalTrainingCommand): Promise<void> {
    this.logger.log(
      {
        orgId: command.orgId,
        userId: command.userId,
        adminUserId: command.adminUserId,
      },
      'Setting org member external training',
    );
    const member = await this.orgMemberResolver.requireMember(command);
    await this.setExternalTrainingUseCase.execute(
      new SetExternalTrainingCommand({
        userId: member.id,
        completedOn: command.completedOn,
        recordedByUserId: command.adminUserId,
      }),
    );
  }
}
