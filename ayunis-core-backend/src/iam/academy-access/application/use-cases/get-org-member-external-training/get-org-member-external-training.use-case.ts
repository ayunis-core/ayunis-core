import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import type { CalendarDay } from 'src/common/types/calendar-day';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { GetAcademyContentQuery } from 'src/domain/academy/application/use-cases/get-academy-content/get-academy-content.query';
import { GetAcademyContentUseCase } from 'src/domain/academy/application/use-cases/get-academy-content/get-academy-content.use-case';
import { GetAcademyProgressQuery } from 'src/domain/academy/application/use-cases/get-academy-progress/get-academy-progress.query';
import { GetAcademyProgressUseCase } from 'src/domain/academy/application/use-cases/get-academy-progress/get-academy-progress.use-case';
import { UnexpectedAcademyAccessError } from 'src/iam/academy-access/application/academy-access.errors';
import { OrgMemberResolver } from 'src/iam/academy-access/application/services/org-member-resolver.service';
import { GetOrgMemberExternalTrainingQuery } from './get-org-member-external-training.query';

export interface OrgMemberAcademyChapter {
  readonly chapterId: UUID;
  readonly title: string;
  /** The member holds a currently valid confirmation of this chapter. */
  readonly confirmedInAcademy: boolean;
}

/**
 * What an org admin sees before recording an external training for a member:
 * the recorded day, if any, beside what the member did in the Academy itself.
 */
export interface OrgMemberExternalTraining {
  readonly completedOn: CalendarDay | null;
  /** Every Academy chapter, in Academy order. */
  readonly chapters: OrgMemberAcademyChapter[];
}

@Injectable()
export class GetOrgMemberExternalTrainingUseCase {
  private readonly logger = new Logger(
    GetOrgMemberExternalTrainingUseCase.name,
  );

  constructor(
    private readonly orgMemberResolver: OrgMemberResolver,
    private readonly getAcademyContentUseCase: GetAcademyContentUseCase,
    private readonly getAcademyProgressUseCase: GetAcademyProgressUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedAcademyAccessError)
  async execute(
    query: GetOrgMemberExternalTrainingQuery,
  ): Promise<OrgMemberExternalTraining> {
    this.logger.log(
      { orgId: query.orgId, userId: query.userId },
      'Getting org member external training',
    );
    const member = await this.orgMemberResolver.requireMember(query);
    const [chapters, progress] = await Promise.all([
      this.getAcademyContentUseCase.execute(new GetAcademyContentQuery()),
      this.getAcademyProgressUseCase.execute(
        new GetAcademyProgressQuery({ userId: member.id }),
      ),
    ]);
    const confirmedChapterIds = new Set(
      progress.chapters
        .filter(({ confirmationValid }) => confirmationValid)
        .map(({ chapterId }) => chapterId),
    );
    return {
      completedOn: progress.externalTrainingCompletedOn,
      chapters: chapters.map(({ id, title }) => ({
        chapterId: id,
        title,
        confirmedInAcademy: confirmedChapterIds.has(id),
      })),
    };
  }
}
