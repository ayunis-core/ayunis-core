import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import type { RunnerCredential } from 'src/domain/environments/application/models/runner-credential.model';
import { AuthenticateEnvironmentRunnerCommand } from 'src/domain/environments/application/use-cases/authenticate-environment-runner/authenticate-environment-runner.command';
import { AuthenticateEnvironmentRunnerUseCase } from 'src/domain/environments/application/use-cases/authenticate-environment-runner/authenticate-environment-runner.use-case';

const BEARER_HEADER = /^Bearer (\S+)$/i;

export type EnvironmentRunnerRequest = Request & {
  environmentRunner?: RunnerCredential;
};

/**
 * Authenticates runner requests on `@Public()` routes by the runner's
 * credential, from the Authorization header only, like `ApiKeyStrategy`.
 * Kept off `request.user`, so a runner is never taken for a signed-in user.
 */
@Injectable()
export class EnvironmentRunnerGuard implements CanActivate {
  constructor(
    private readonly authenticateEnvironmentRunnerUseCase: AuthenticateEnvironmentRunnerUseCase,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<EnvironmentRunnerRequest>();
    const credential = BEARER_HEADER.exec(
      request.headers.authorization ?? '',
    )?.[1];
    request.environmentRunner =
      await this.authenticateEnvironmentRunnerUseCase.execute(
        new AuthenticateEnvironmentRunnerCommand(credential),
      );
    return true;
  }
}
