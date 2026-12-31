import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum TeamMemberErrorCode {
  TEAM_MEMBER_NOT_FOUND = 'TEAM_MEMBER_NOT_FOUND',
  USER_ALREADY_TEAM_MEMBER = 'USER_ALREADY_TEAM_MEMBER',
  USER_NOT_IN_SAME_ORG = 'USER_NOT_IN_SAME_ORG',
  TEAM_LAST_ADMIN = 'TEAM_LAST_ADMIN',
  UNEXPECTED_TEAM_MEMBER_ERROR = 'UNEXPECTED_TEAM_MEMBER_ERROR',
}

export abstract class TeamMemberError extends ApplicationError {
  constructor(
    message: string,
    code: TeamMemberErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

export class TeamLastAdminError extends TeamMemberError {
  constructor(teamId: string, metadata?: ErrorMetadata) {
    super(
      `Team '${teamId}' must keep at least one admin`,
      TeamMemberErrorCode.TEAM_LAST_ADMIN,
      409,
      metadata,
    );
  }
}
