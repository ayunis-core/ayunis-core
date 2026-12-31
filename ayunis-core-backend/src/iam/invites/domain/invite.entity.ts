import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import type { UserRole } from 'src/common/context/role.object';
import { isInviteExpired } from './invite-expiry';
import { InviteStatus } from './invite-status.enum';
import {
  InviteAlreadyAcceptedError,
  InviteNotExpiredError,
} from './invite.errors';

export class Invite {
  public readonly id: UUID;
  public readonly email: string;
  public readonly orgId: UUID;
  public readonly role: UserRole;
  public readonly inviterId?: UUID;
  public readonly createdAt: Date;
  public acceptedAt?: Date;
  public readonly expiresAt: Date;
  public readonly teamIds: UUID[];
  public readonly teams?: { id: UUID; name: string }[];

  constructor(params: {
    id?: UUID;
    email: string;
    orgId: UUID;
    role: UserRole;
    inviterId?: UUID;
    createdAt?: Date;
    acceptedAt?: Date;
    expiresAt: Date;
    teamIds?: UUID[];
    teams?: { id: UUID; name: string }[];
  }) {
    this.id = params.id ?? randomUUID();
    this.email = params.email;
    this.orgId = params.orgId;
    this.role = params.role;
    this.inviterId = params.inviterId;
    this.createdAt = params.createdAt ?? new Date();
    this.acceptedAt = params.acceptedAt;
    this.expiresAt = params.expiresAt;
    this.teamIds = [...new Set(params.teamIds ?? [])];
    this.teams = params.teams;
  }

  isExpired(now: Date): boolean {
    return isInviteExpired(this.expiresAt, now);
  }

  status(now: Date): InviteStatus {
    if (this.acceptedAt) return InviteStatus.ACCEPTED;
    return this.isExpired(now) ? InviteStatus.EXPIRED : InviteStatus.PENDING;
  }

  assertCanBeResent(now: Date): void {
    if (this.acceptedAt) throw new InviteAlreadyAcceptedError();
    if (!this.isExpired(now)) throw new InviteNotExpiredError(this.id);
  }

  renew(expiresAt: Date): Invite {
    return new Invite({
      email: this.email,
      orgId: this.orgId,
      role: this.role,
      inviterId: this.inviterId,
      expiresAt,
      teamIds: this.teamIds,
    });
  }
}
