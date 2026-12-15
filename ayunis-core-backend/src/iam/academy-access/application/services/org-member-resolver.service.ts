import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { OrgMemberNotFoundError } from 'src/iam/academy-access/application/academy-access.errors';
import { FindUsersByIdsQuery } from 'src/iam/users/application/use-cases/find-users-by-ids/find-users-by-ids.query';
import { FindUsersByIdsUseCase } from 'src/iam/users/application/use-cases/find-users-by-ids/find-users-by-ids.use-case';
import type { User } from 'src/iam/users/domain/user.entity';

@Injectable()
export class OrgMemberResolver {
  constructor(private readonly findUsersByIdsUseCase: FindUsersByIdsUseCase) {}

  /**
   * An unknown id and a member of another org both answer the same 404, so
   * admin endpoints cannot be used to probe whether a user id exists elsewhere.
   */
  async requireMember(params: { orgId: UUID; userId: UUID }): Promise<User> {
    // The lookup uses the caller's org context; this also checks the explicit org.
    const members = await this.findUsersByIdsUseCase.execute(
      new FindUsersByIdsQuery([params.userId]),
    );
    const member = members.at(0);
    if (member?.orgId !== params.orgId) {
      throw new OrgMemberNotFoundError({ userId: params.userId });
    }
    return member;
  }
}
