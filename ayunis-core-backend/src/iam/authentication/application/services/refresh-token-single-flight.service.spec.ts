import { RefreshTokenCommand } from 'src/iam/authentication/application/use-cases/refresh-token/refresh-token.command';
import { AuthTokens } from 'src/iam/authentication/domain/auth-tokens.entity';
import { RefreshTokenSingleFlightService } from './refresh-token-single-flight.service';

describe('RefreshTokenSingleFlightService', () => {
  let refresh: jest.Mock<Promise<AuthTokens>, [RefreshTokenCommand]>;
  let service: RefreshTokenSingleFlightService;
  const run = (command: RefreshTokenCommand): Promise<AuthTokens> =>
    service.run(command, () => refresh(command));

  beforeEach(() => {
    refresh = jest.fn();
    service = new RefreshTokenSingleFlightService();
  });

  it('shares one refresh across concurrent calls with the same token and mode', async () => {
    let releaseRefresh: (tokens: AuthTokens) => void;
    const refreshResult = new Promise<AuthTokens>((resolve) => {
      releaseRefresh = resolve;
    });
    refresh.mockReturnValue(refreshResult);
    const command = new RefreshTokenCommand('shared-refresh-token');

    const refreshes = Array.from({ length: 4 }, () => run(command));

    expect(refresh).toHaveBeenCalledTimes(1);
    releaseRefresh!(
      new AuthTokens('renewed-access-token', 'rotated-refresh-token'),
    );
    await expect(Promise.all(refreshes)).resolves.toEqual([
      expect.objectContaining({ refresh_token: 'rotated-refresh-token' }),
      expect.objectContaining({ refresh_token: 'rotated-refresh-token' }),
      expect.objectContaining({ refresh_token: 'rotated-refresh-token' }),
      expect.objectContaining({ refresh_token: 'rotated-refresh-token' }),
    ]);

    refresh.mockResolvedValueOnce(
      new AuthTokens('later-access-token', 'later-refresh-token'),
    );
    await expect(run(command)).resolves.toEqual(
      expect.objectContaining({ refresh_token: 'later-refresh-token' }),
    );
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('removes a failed flight so the same token can retry', async () => {
    const command = new RefreshTokenCommand('retryable-refresh-token');
    const outage = new Error('database unavailable');
    refresh.mockRejectedValueOnce(outage);

    await expect(Promise.all([run(command), run(command)])).rejects.toBe(
      outage,
    );

    refresh.mockResolvedValueOnce(
      new AuthTokens('renewed-access-token', 'rotated-refresh-token'),
    );
    await expect(run(command)).resolves.toEqual(
      expect.objectContaining({ refresh_token: 'rotated-refresh-token' }),
    );
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('shares concurrent client-bound refreshes', async () => {
    refresh.mockResolvedValue(new AuthTokens('access-token', 'refresh-token'));
    const command = new RefreshTokenCommand('outlook-refresh-token', true);

    await Promise.all([run(command), run(command)]);

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledWith(
      expect.objectContaining({ clientBound: true }),
    );
  });

  it('refreshes different tokens independently', async () => {
    refresh.mockImplementation(async (command) =>
      Promise.resolve(
        new AuthTokens(
          `access-for-${command.refreshToken}`,
          `rotated-${command.refreshToken}`,
        ),
      ),
    );

    await Promise.all([
      run(new RefreshTokenCommand('first-refresh-token')),
      run(new RefreshTokenCommand('second-refresh-token')),
    ]);

    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('keeps cookie and client-bound refresh security checks independent', async () => {
    refresh.mockResolvedValue(new AuthTokens('access-token', 'refresh-token'));

    await Promise.all([
      run(new RefreshTokenCommand('same-token', false)),
      run(new RefreshTokenCommand('same-token', true)),
    ]);

    expect(refresh).toHaveBeenCalledTimes(2);
    expect(refresh).toHaveBeenCalledWith(
      expect.objectContaining({ clientBound: false }),
    );
    expect(refresh).toHaveBeenCalledWith(
      expect.objectContaining({ clientBound: true }),
    );
  });
});
