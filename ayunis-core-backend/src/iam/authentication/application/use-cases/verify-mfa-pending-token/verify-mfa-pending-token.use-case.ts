import { Injectable } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedAuthenticationError } from 'src/iam/authentication/application/authentication.errors';
import type { MfaPendingJwtPayload } from 'src/iam/authentication/application/models/mfa-pending-jwt-payload.model';
import { MfaPendingJwtService } from 'src/iam/authentication/application/services/mfa-pending-jwt.service';
import { VerifyMfaPendingTokenQuery } from './verify-mfa-pending-token.query';

@Injectable()
export class VerifyMfaPendingTokenUseCase {
  constructor(private readonly mfaPendingJwtService: MfaPendingJwtService) {}

  @HandleUnexpectedErrors(UnexpectedAuthenticationError)
  async execute(
    query: VerifyMfaPendingTokenQuery,
  ): Promise<MfaPendingJwtPayload> {
    return Promise.resolve(this.mfaPendingJwtService.verify(query.token));
  }
}
