import type { ActiveUser } from 'src/iam/authentication/domain/active-user.entity';

export const AUTHENTICATION_REPOSITORY = 'AUTHENTICATION_REPOSITORY';

export abstract class AuthenticationRepository {
  abstract generateAccessToken(
    user: ActiveUser,
    orgSessionVersion?: number,
  ): Promise<string>;
}
