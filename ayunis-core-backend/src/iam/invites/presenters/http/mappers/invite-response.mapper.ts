import { Injectable } from '@nestjs/common';
import { Invite } from 'src/iam/invites/domain/invite.entity';
import {
  InviteResponseDto,
  InviteDetailResponseDto,
  AcceptInviteResponseDto,
  PaginatedInvitesListResponseDto,
} from 'src/iam/invites/presenters/http/dtos/invite-response.dto';
import { InviteWithOrgDetails } from 'src/iam/invites/application/use-cases/get-invite-by-token/get-invite-by-token.use-case';
import { Paginated } from 'src/common/pagination/paginated.entity';

@Injectable()
export class InviteResponseMapper {
  toDto(invite: Invite): InviteResponseDto {
    return {
      id: invite.id,
      email: invite.email,
      role: invite.role,
      status: invite.status(new Date()),
      sentDate: invite.createdAt,
      expiresAt: invite.expiresAt,
      acceptedAt: invite.acceptedAt,
    };
  }

  toPaginatedDto(
    paginated: Paginated<Invite>,
  ): PaginatedInvitesListResponseDto {
    return {
      data: paginated.data.map((invite) => ({
        ...this.toDto(invite),
        teams: invite.teams ?? [],
      })),
      pagination: {
        limit: paginated.limit,
        offset: paginated.offset,
        total: paginated.total,
      },
    };
  }

  toDetailDto(inviteWithOrg: InviteWithOrgDetails): InviteDetailResponseDto {
    return {
      id: inviteWithOrg.id,
      orgId: inviteWithOrg.orgId,
      email: inviteWithOrg.email,
      role: inviteWithOrg.role,
      status: inviteWithOrg.status,
      sentDate: inviteWithOrg.sentDate,
      expiresAt: inviteWithOrg.expiresAt,
      acceptedAt: inviteWithOrg.acceptedAt,
      organizationName: inviteWithOrg.organizationName,
      localPasswordLoginEnabled: inviteWithOrg.localPasswordLoginEnabled,
    };
  }

  toAcceptResponseDto(data: {
    inviteId: string;
    email: string;
    orgId: string;
  }): AcceptInviteResponseDto {
    return {
      inviteId: data.inviteId,
      email: data.email,
      orgId: data.orgId,
    };
  }
}
