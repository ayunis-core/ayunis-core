import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { EnvironmentRunnerRequest } from 'src/domain/environments/application/guards/environment-runner.guard';
import type { RunnerCredential } from 'src/domain/environments/application/models/runner-credential.model';

/** The runner `EnvironmentRunnerGuard` authenticated. */
export const EnvironmentRunner = createParamDecorator(
  (_data: unknown, context: ExecutionContext): RunnerCredential => {
    const runner = context
      .switchToHttp()
      .getRequest<EnvironmentRunnerRequest>().environmentRunner;
    if (!runner) {
      throw new Error('EnvironmentRunnerGuard did not run for this route');
    }
    return runner;
  },
);
