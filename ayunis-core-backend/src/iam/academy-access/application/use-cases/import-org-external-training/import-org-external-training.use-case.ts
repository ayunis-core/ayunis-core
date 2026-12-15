import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { CalendarDay } from 'src/common/types/calendar-day';
import { SetExternalTrainingsCommand } from 'src/domain/academy/application/use-cases/set-external-trainings/set-external-trainings.command';
import type { ExternalTrainingEntry } from 'src/domain/academy/application/use-cases/set-external-trainings/set-external-trainings.command';
import {
  SetExternalTrainingsOutcome,
  SetExternalTrainingsUseCase,
} from 'src/domain/academy/application/use-cases/set-external-trainings/set-external-trainings.use-case';
import { UnexpectedAcademyAccessError } from 'src/iam/academy-access/application/academy-access.errors';
import { FindUsersByEmailsQuery } from 'src/iam/users/application/use-cases/find-users-by-emails/find-users-by-emails.query';
import { FindUsersByEmailsUseCase } from 'src/iam/users/application/use-cases/find-users-by-emails/find-users-by-emails.use-case';
import type { User } from 'src/iam/users/domain/user.entity';
import { ImportOrgExternalTrainingCommand } from './import-org-external-training.command';
import type { ExternalTrainingImportRow } from './import-org-external-training.command';

export enum ExternalTrainingImportOutcome {
  IMPORTED = 'imported',
  UNCHANGED = 'unchanged',
  /** No member of the admin's org has this email; says nothing about other orgs. */
  NOT_FOUND = 'not_found',
  INVALID_DATE = 'invalid_date',
  DATE_IN_FUTURE = 'date_in_future',
  DATE_OUTSIDE_VALIDITY = 'date_outside_validity',
  DUPLICATE = 'duplicate',
}

export interface ExternalTrainingImportResult {
  readonly email: string;
  readonly outcome: ExternalTrainingImportOutcome;
}

const WRITTEN = {
  [SetExternalTrainingsOutcome.RECORDED]:
    ExternalTrainingImportOutcome.IMPORTED,
  [SetExternalTrainingsOutcome.UNCHANGED]:
    ExternalTrainingImportOutcome.UNCHANGED,
  [SetExternalTrainingsOutcome.DATE_IN_FUTURE]:
    ExternalTrainingImportOutcome.DATE_IN_FUTURE,
  [SetExternalTrainingsOutcome.DATE_OUTSIDE_VALIDITY]:
    ExternalTrainingImportOutcome.DATE_OUTSIDE_VALIDITY,
};

const emailKey = (email: string) => email.trim().toLowerCase();

/**
 * Records one external training day per listed member of the admin's org,
 * with one lookup of the members and one bulk write. A row that cannot be
 * applied is reported instead of failing the rows around it.
 */
@Injectable()
export class ImportOrgExternalTrainingUseCase {
  private readonly logger = new Logger(ImportOrgExternalTrainingUseCase.name);

  constructor(
    private readonly findUsersByEmailsUseCase: FindUsersByEmailsUseCase,
    private readonly setExternalTrainingsUseCase: SetExternalTrainingsUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedAcademyAccessError)
  async execute(
    command: ImportOrgExternalTrainingCommand,
  ): Promise<ExternalTrainingImportResult[]> {
    const { orgId, adminUserId, rows } = command;
    this.logger.log(
      { orgId, adminUserId, rowCount: rows.length },
      'Importing external trainings',
    );

    const members = await this.membersByEmail(command);
    const seen = new Set<string>();
    const sorted: SortedRow[] = rows.map((row) => {
      const key = emailKey(row.email);
      const sortedRow = seen.has(key)
        ? { skipped: ExternalTrainingImportOutcome.DUPLICATE }
        : sortRow(row, members.get(key));
      seen.add(key);
      return sortedRow;
    });

    const written = await this.setExternalTrainingsUseCase.execute(
      new SetExternalTrainingsCommand({
        recordedByUserId: adminUserId,
        entries: sorted.flatMap((row) => ('entry' in row ? [row.entry] : [])),
      }),
    );
    let next = 0;
    return rows.map(({ email }, index) => {
      const row = sorted[index];
      const outcome = 'entry' in row ? WRITTEN[written[next++]] : row.skipped;
      return { email, outcome };
    });
  }

  private async membersByEmail(
    command: ImportOrgExternalTrainingCommand,
  ): Promise<Map<string, User>> {
    // The lookup spans every org, so the org filter here is what keeps an
    // admin from reaching, or learning about, members elsewhere.
    const users = await this.findUsersByEmailsUseCase.execute(
      new FindUsersByEmailsQuery(
        command.rows.map(({ email }) => emailKey(email)),
      ),
    );
    return new Map(
      users
        .filter((user) => user.orgId === command.orgId)
        .map((user) => [emailKey(user.email), user]),
    );
  }
}

type SortedRow =
  | { readonly entry: ExternalTrainingEntry }
  | { readonly skipped: ExternalTrainingImportOutcome };

function sortRow(
  row: ExternalTrainingImportRow,
  member: User | undefined,
): SortedRow {
  const day = CalendarDay.parse(row.completedOn.trim());
  if (!day) return { skipped: ExternalTrainingImportOutcome.INVALID_DATE };
  if (!member) return { skipped: ExternalTrainingImportOutcome.NOT_FOUND };
  return { entry: { userId: member.id, completedOn: day } };
}
