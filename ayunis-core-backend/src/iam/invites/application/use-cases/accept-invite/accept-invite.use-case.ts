import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { InviteAlreadyAcceptedError } from 'src/iam/invites/domain/invite.errors';
import {
  InviteExpiredError,
  InviteNotFoundError,
  InvalidInviteTokenError,
  InvalidPasswordError,
  UnexpectedInviteError,
  UserAlreadyExistsError,
} from 'src/iam/invites/application/invites.errors';
import { LocalPasswordLoginDisabledError } from 'src/iam/authentication/application/authentication.errors';
import { InvitesRepository } from 'src/iam/invites/application/ports/invites.repository.port';
import {
  InviteJwtService,
  type InviteJwtPayload,
} from 'src/iam/invites/application/services/invite-jwt.service';
import { AcceptInviteCommand } from 'src/iam/invites/application/use-cases/accept-invite/accept-invite.command';
import { Invite } from 'src/iam/invites/domain/invite.entity';
import { AcquireSeatAllocationLockUseCase } from 'src/iam/subscriptions/application/use-cases/acquire-seat-allocation-lock/acquire-seat-allocation-lock.use-case';
import { CreateUserCommand } from 'src/iam/users/application/use-cases/create-user/create-user.command';
import { CreateUserUseCase } from 'src/iam/users/application/use-cases/create-user/create-user.use-case';
import { FindUserByEmailQuery } from 'src/iam/users/application/use-cases/find-user-by-email/find-user-by-email.query';
import { FindUserByEmailUseCase } from 'src/iam/users/application/use-cases/find-user-by-email/find-user-by-email.use-case';
import { IsValidPasswordQuery } from 'src/iam/users/application/use-cases/is-valid-password/is-valid-password.query';
import { IsValidPasswordUseCase } from 'src/iam/users/application/use-cases/is-valid-password/is-valid-password.use-case';
import { PublishUserCreatedCommand } from 'src/iam/users/application/use-cases/publish-user-created/publish-user-created.command';
import { PublishUserCreatedUseCase } from 'src/iam/users/application/use-cases/publish-user-created/publish-user-created.use-case';
import type { User } from 'src/iam/users/domain/user.entity';
import { GetOrgAuthenticationPolicyQuery } from 'src/iam/sso/application/use-cases/get-org-authentication-policy/get-org-authentication-policy.query';
import { GetOrgAuthenticationPolicyUseCase } from 'src/iam/sso/application/use-cases/get-org-authentication-policy/get-org-authentication-policy.use-case';
import { AssignUserToTeamsCommand } from 'src/iam/teams/application/use-cases/assign-user-to-teams/assign-user-to-teams.command';
import { AssignUserToTeamsUseCase } from 'src/iam/teams/application/use-cases/assign-user-to-teams/assign-user-to-teams.use-case';

@Injectable()
export class AcceptInviteUseCase {
  private readonly logger = new Logger(AcceptInviteUseCase.name);

  constructor(
    private readonly invitesRepository: InvitesRepository,
    private readonly inviteJwtService: InviteJwtService,
    private readonly createUserUseCase: CreateUserUseCase,
    private readonly isValidPasswordUseCase: IsValidPasswordUseCase,
    private readonly findUserByEmailUseCase: FindUserByEmailUseCase,
    private readonly publishUserCreated: PublishUserCreatedUseCase,
    private readonly acquireAllocationLock: AcquireSeatAllocationLockUseCase,
    private readonly getOrgAuthenticationPolicy: GetOrgAuthenticationPolicyUseCase,
    private readonly assignUserToTeams: AssignUserToTeamsUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedInviteError)
  async execute(
    command: AcceptInviteCommand,
  ): Promise<{ inviteId: string; email: string; orgId: string }> {
    this.logger.log({ hasToken: !!command.inviteToken }, 'execute');

    const invite = await this.resolveValidatedInvite(command);
    const preparedUser = await this.createUserUseCase.prepare(
      new CreateUserCommand({
        email: invite.email,
        password: command.password,
        orgId: invite.orgId,
        name: command.userName,
        role: invite.role,
        emailVerified: true,
        hasAcceptedMarketing: command.hasAcceptedMarketing,
        department: command.department,
      }),
    );

    const user = await this.acceptAndCreateUser(invite, preparedUser);
    await this.publishUserCreated.execute(new PublishUserCreatedCommand(user));
    this.logger.debug(
      { inviteId: invite.id, email: invite.email },
      'Invite accepted successfully',
    );

    return {
      inviteId: invite.id,
      email: invite.email,
      orgId: invite.orgId,
    };
  }

  @Transactional()
  private async acceptAndCreateUser(
    invite: Invite,
    preparedUser: User,
  ): Promise<User> {
    await this.assertLocalPasswordAdmissionAllowed(invite.orgId, true);
    await this.acquireAllocationLock.execute(invite.orgId);
    this.rejectExpiredInvite(invite);
    await this.rejectExistingUser(invite.email);
    if (!(await this.invitesRepository.accept(invite.id))) {
      throw new InviteAlreadyAcceptedError({ inviteId: invite.id });
    }
    const user =
      await this.createUserUseCase.createPreparedWithoutPublishing(
        preparedUser,
      );
    await this.assignUserToTeams.execute(
      new AssignUserToTeamsCommand(user.id, invite.orgId, invite.teamIds),
    );
    return user;
  }

  private async resolveValidatedInvite(
    command: AcceptInviteCommand,
  ): Promise<Invite> {
    let payload: InviteJwtPayload;
    try {
      payload = this.inviteJwtService.verifyInviteToken(command.inviteToken);
    } catch (error) {
      this.logger.error({ err: error as Error }, 'Invalid invite token');
      throw new InvalidInviteTokenError('Token verification failed');
    }

    const invite = await this.invitesRepository.findOne(payload.inviteId);
    if (!invite) {
      this.logger.error({ inviteId: payload.inviteId }, 'Invite not found');
      throw new InviteNotFoundError(payload.inviteId);
    }

    await this.rejectExistingUser(invite.email);
    if (invite.acceptedAt) {
      this.logger.error({ inviteId: invite.id }, 'Invite already accepted');
      throw new InviteAlreadyAcceptedError({ inviteId: invite.id });
    }
    this.rejectExpiredInvite(invite);
    await this.assertLocalPasswordAdmissionAllowed(invite.orgId);

    if (
      !(await this.isValidPasswordUseCase.execute(
        new IsValidPasswordQuery(command.password),
      ))
    ) {
      throw new InvalidPasswordError();
    }
    return invite;
  }

  private async assertLocalPasswordAdmissionAllowed(
    orgId: UUID,
    lockPolicy = false,
  ): Promise<void> {
    const policy = await this.getOrgAuthenticationPolicy.execute(
      new GetOrgAuthenticationPolicyQuery(orgId, lockPolicy),
    );
    if (!policy.localPasswordLoginEnabled) {
      throw new LocalPasswordLoginDisabledError();
    }
  }

  private async rejectExistingUser(email: string): Promise<void> {
    const existingUser = await this.findUserByEmailUseCase.execute(
      new FindUserByEmailQuery(email),
    );
    if (existingUser) throw new UserAlreadyExistsError();
  }

  private rejectExpiredInvite(invite: Invite): void {
    if (!invite.isExpired(new Date())) return;
    this.logger.error(
      { inviteId: invite.id, expiresAt: invite.expiresAt },
      'Invite expired',
    );
    throw new InviteExpiredError({
      inviteId: invite.id,
      expiresAt: invite.expiresAt,
    });
  }
}
