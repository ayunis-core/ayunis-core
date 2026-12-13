import { Injectable } from '@nestjs/common';
import type { RefreshTokenCommand } from 'src/iam/authentication/application/use-cases/refresh-token/refresh-token.command';
import type { AuthTokens } from 'src/iam/authentication/domain/auth-tokens.entity';

@Injectable()
export class RefreshTokenSingleFlightService {
  private readonly inFlightRefreshes = new Map<string, Promise<AuthTokens>>();

  run(
    command: RefreshTokenCommand,
    refresh: () => Promise<AuthTokens>,
  ): Promise<AuthTokens> {
    const key = this.keyFor(command);
    const inFlight = this.inFlightRefreshes.get(key);
    if (inFlight) return inFlight;

    const flight = this.runFlight(key, refresh);
    this.inFlightRefreshes.set(key, flight);
    return flight;
  }

  private keyFor(command: RefreshTokenCommand): string {
    return `${command.clientBound ? 'client' : 'cookie'}:${command.refreshToken}`;
  }

  private async runFlight(
    key: string,
    refresh: () => Promise<AuthTokens>,
  ): Promise<AuthTokens> {
    try {
      return await refresh();
    } finally {
      this.inFlightRefreshes.delete(key);
    }
  }
}
