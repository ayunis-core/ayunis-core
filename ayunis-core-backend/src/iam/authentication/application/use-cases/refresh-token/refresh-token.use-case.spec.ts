let mockTransactionActive = false;

jest.mock('@nestjs-cls/transactional', () => ({
  Transactional:
    () =>
    (_target: object, _propertyKey: string, descriptor: PropertyDescriptor) => {
      const original = descriptor.value as (...args: unknown[]) => unknown;
      descriptor.value = async function (...args: unknown[]) {
        mockTransactionActive = true;
        try {
          return await original.apply(this, args);
        } finally {
          mockTransactionActive = false;
        }
      };
      return descriptor;
    },
}));

import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { RefreshTokenUseCase } from './refresh-token.use-case';
import { RefreshTokenCommand } from './refresh-token.command';
import type { AuthenticationRepository } from 'src/iam/authentication/application/ports/authentication.repository';
import { AUTHENTICATION_REPOSITORY } from 'src/iam/authentication/application/tokens/authentication-repository.token';
import { JwtService } from '@nestjs/jwt';
import { FindUserByIdUseCase } from 'src/iam/users/application/use-cases/find-user-by-id/find-user-by-id.use-case';
import { User } from 'src/iam/users/domain/user.entity';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import {
  InvalidTokenError,
  LocalPasswordLoginDisabledError,
} from 'src/iam/authentication/application/authentication.errors';
import { RotateSessionUseCase } from 'src/iam/sessions/application/use-cases/rotate-session/rotate-session.use-case';
import { CreateSessionUseCase } from 'src/iam/sessions/application/use-cases/create-session/create-session.use-case';
import {
  RefreshTokenReuseError,
  UnexpectedSessionsError,
} from 'src/iam/sessions/application/sessions.errors';
import { ServiceUnavailableError } from 'src/common/errors/service-unavailable.error';
import type { UUID } from 'crypto';
import { SessionAuthenticationMethod } from 'src/iam/sessions/domain/value-objects/session-authentication-method.enum';
import { LocalPasswordLoginPolicyService } from 'src/iam/authentication/application/services/local-password-login-policy.service';
import { RefreshTokenSingleFlightService } from 'src/iam/authentication/application/services/refresh-token-single-flight.service';
import { PrepareSessionRotationUseCase } from 'src/iam/sessions/application/use-cases/prepare-session-rotation/prepare-session-rotation.use-case';
import { RevokeSessionFamilyUseCase } from 'src/iam/sessions/application/use-cases/revoke-session-family/revoke-session-family.use-case';
import { RevokeSessionFamilyCommand } from 'src/iam/sessions/application/use-cases/revoke-session-family/revoke-session-family.command';

describe('RefreshTokenUseCase', () => {
  let useCase: RefreshTokenUseCase;
  let mockAuthRepository: Partial<AuthenticationRepository>;
  let mockJwtService: { verify: jest.Mock };
  let mockFindUserByIdUseCase: { execute: jest.Mock };
  let mockPrepareSessionRotationUseCase: { execute: jest.Mock };
  let mockRotateSessionUseCase: { execute: jest.Mock };
  let mockCreateSessionUseCase: { execute: jest.Mock };
  let mockRevokeSessionFamilyUseCase: { execute: jest.Mock };
  let mockLocalPasswordLoginPolicy: {
    assertSessionIssuanceAllowed: jest.Mock;
  };

  const userId = 'user-id-123' as UUID;
  const opaqueToken = 'opaque-refresh-token-no-dots';
  const legacyJwt = 'header.payload.signature';

  const buildUser = () =>
    new User({
      id: userId,
      email: 'test@example.com',
      emailVerified: false,
      passwordHash: 'hash',
      role: UserRole.USER,
      orgId: 'org-id' as UUID,
      name: 'name',
      hasAcceptedMarketing: false,
    });

  beforeEach(async () => {
    mockTransactionActive = false;
    mockAuthRepository = { generateAccessToken: jest.fn() };
    mockJwtService = { verify: jest.fn() };
    mockFindUserByIdUseCase = { execute: jest.fn() };
    mockPrepareSessionRotationUseCase = { execute: jest.fn() };
    mockRotateSessionUseCase = { execute: jest.fn() };
    mockCreateSessionUseCase = { execute: jest.fn() };
    mockRevokeSessionFamilyUseCase = { execute: jest.fn() };
    mockLocalPasswordLoginPolicy = {
      assertSessionIssuanceAllowed: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RefreshTokenUseCase,
        { provide: AUTHENTICATION_REPOSITORY, useValue: mockAuthRepository },
        { provide: JwtService, useValue: mockJwtService },
        { provide: FindUserByIdUseCase, useValue: mockFindUserByIdUseCase },
        {
          provide: PrepareSessionRotationUseCase,
          useValue: mockPrepareSessionRotationUseCase,
        },
        { provide: RotateSessionUseCase, useValue: mockRotateSessionUseCase },
        { provide: CreateSessionUseCase, useValue: mockCreateSessionUseCase },
        {
          provide: RevokeSessionFamilyUseCase,
          useValue: mockRevokeSessionFamilyUseCase,
        },
        {
          provide: LocalPasswordLoginPolicyService,
          useValue: mockLocalPasswordLoginPolicy,
        },
        RefreshTokenSingleFlightService,
      ],
    }).compile();

    useCase = module.get<RefreshTokenUseCase>(RefreshTokenUseCase);

    jest
      .spyOn(mockAuthRepository, 'generateAccessToken')
      .mockResolvedValue('new-access-token');
    mockFindUserByIdUseCase.execute.mockResolvedValue(buildUser());
    mockPrepareSessionRotationUseCase.execute.mockResolvedValue({
      userId,
      authenticationMethod: SessionAuthenticationMethod.PASSWORD,
    });
    mockLocalPasswordLoginPolicy.assertSessionIssuanceAllowed.mockResolvedValue(
      0,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should rotate an opaque token and return a new token pair', async () => {
    mockRotateSessionUseCase.execute.mockResolvedValue({
      userId,
      refreshToken: 'rotated-refresh-token',
      authenticationMethod: SessionAuthenticationMethod.PASSWORD,
    });

    const result = await useCase.execute(new RefreshTokenCommand(opaqueToken));

    expect(result.access_token).toBe('new-access-token');
    expect(result.refresh_token).toBe('rotated-refresh-token');
    expect(mockPrepareSessionRotationUseCase.execute).toHaveBeenCalled();
    expect(mockRotateSessionUseCase.execute).toHaveBeenCalled();
    expect(
      mockLocalPasswordLoginPolicy.assertSessionIssuanceAllowed.mock
        .invocationCallOrder[0],
    ).toBeLessThan(
      mockRotateSessionUseCase.execute.mock.invocationCallOrder[0],
    );
    expect(mockJwtService.verify).not.toHaveBeenCalled();
  });

  // Parallel requests holding the same cookie must not each rotate the session
  // and occupy a database connection (AYC-1858).
  it('rotates once for concurrent refreshes of the same token', async () => {
    mockRotateSessionUseCase.execute.mockResolvedValue({
      userId,
      refreshToken: 'rotated-refresh-token',
      authenticationMethod: SessionAuthenticationMethod.PASSWORD,
    });
    const command = new RefreshTokenCommand(opaqueToken);

    const results = await Promise.all([
      useCase.execute(command),
      useCase.execute(command),
    ]);

    expect(results.map((tokens) => tokens.refresh_token)).toEqual([
      'rotated-refresh-token',
      'rotated-refresh-token',
    ]);
    expect(mockRotateSessionUseCase.execute).toHaveBeenCalledTimes(1);
  });

  // A pane session must stay restricted after its first refresh.
  it('signs the access token for the client of the rotated session', async () => {
    mockRotateSessionUseCase.execute.mockResolvedValue({
      userId,
      refreshToken: 'rotated-refresh-token',
      authenticationMethod: SessionAuthenticationMethod.PASSWORD,
      client: 'outlook',
    });

    await useCase.execute(new RefreshTokenCommand(opaqueToken));

    expect(mockAuthRepository.generateAccessToken).toHaveBeenCalledWith(
      expect.objectContaining({ id: userId, client: 'outlook' }),
      0,
    );
  });

  // A body refresh may only continue a token-client session; a browser
  // session's token must never turn into an unrestricted bearer token.
  describe('client-bound refresh', () => {
    it('rotates a session that belongs to a client', async () => {
      mockPrepareSessionRotationUseCase.execute.mockResolvedValue({
        userId,
        authenticationMethod: SessionAuthenticationMethod.PASSWORD,
        client: 'outlook',
      });
      mockRotateSessionUseCase.execute.mockResolvedValue({
        userId,
        refreshToken: 'rotated-refresh-token',
        authenticationMethod: SessionAuthenticationMethod.PASSWORD,
        client: 'outlook',
      });

      const result = await useCase.execute(
        new RefreshTokenCommand(opaqueToken, true),
      );

      expect(result.refresh_token).toBe('rotated-refresh-token');
    });

    it('rejects a session without a client before rotating it', async () => {
      await expect(
        useCase.execute(new RefreshTokenCommand(opaqueToken, true)),
      ).rejects.toBeInstanceOf(InvalidTokenError);
      expect(mockRotateSessionUseCase.execute).not.toHaveBeenCalled();
    });

    it('rejects a legacy JWT refresh token', async () => {
      mockJwtService.verify.mockReturnValue({ sub: userId, type: 'refresh' });

      await expect(
        useCase.execute(new RefreshTokenCommand(legacyJwt, true)),
      ).rejects.toBeInstanceOf(InvalidTokenError);
      expect(mockCreateSessionUseCase.execute).not.toHaveBeenCalled();
    });
  });

  it('revokes a rotated password family when the organization requires SSO', async () => {
    mockRotateSessionUseCase.execute.mockResolvedValue({
      userId,
      refreshToken: 'rotated-refresh-token',
      authenticationMethod: SessionAuthenticationMethod.PASSWORD,
    });
    mockLocalPasswordLoginPolicy.assertSessionIssuanceAllowed.mockRejectedValue(
      new LocalPasswordLoginDisabledError(),
    );

    await expect(
      useCase.execute(new RefreshTokenCommand(opaqueToken)),
    ).rejects.toBeInstanceOf(LocalPasswordLoginDisabledError);
    expect(mockRotateSessionUseCase.execute).not.toHaveBeenCalled();
    expect(mockAuthRepository.generateAccessToken).not.toHaveBeenCalled();
  });

  it('does not apply the local password policy to SSO refresh', async () => {
    mockPrepareSessionRotationUseCase.execute.mockResolvedValue({
      userId,
      authenticationMethod: SessionAuthenticationMethod.SSO,
    });
    mockRotateSessionUseCase.execute.mockResolvedValue({
      userId,
      refreshToken: 'rotated-refresh-token',
      authenticationMethod: SessionAuthenticationMethod.SSO,
    });

    await expect(
      useCase.execute(new RefreshTokenCommand(opaqueToken)),
    ).resolves.toBeDefined();
    expect(
      mockLocalPasswordLoginPolicy.assertSessionIssuanceAllowed,
    ).toHaveBeenCalledWith(expect.anything(), SessionAuthenticationMethod.SSO);
  });

  it('revokes post-grace replay after the transaction and preserves the theft response', async () => {
    mockRotateSessionUseCase.execute.mockRejectedValue(
      new RefreshTokenReuseError(),
    );
    mockRevokeSessionFamilyUseCase.execute.mockImplementation(() => {
      expect(mockTransactionActive).toBe(false);
      return Promise.resolve(null);
    });

    await expect(
      useCase.execute(new RefreshTokenCommand(opaqueToken)),
    ).rejects.toThrow(RefreshTokenReuseError);
    expect(mockRevokeSessionFamilyUseCase.execute).toHaveBeenCalledWith(
      new RevokeSessionFamilyCommand(opaqueToken),
    );
  });

  it('maps a database statement timeout during rotation to service unavailable', async () => {
    const statementTimeout = Object.assign(
      new Error('canceling statement due to statement timeout'),
      { code: '57014' },
    );
    mockRotateSessionUseCase.execute.mockRejectedValue(
      new UnexpectedSessionsError(statementTimeout),
    );

    await expect(
      useCase.execute(new RefreshTokenCommand(opaqueToken)),
    ).rejects.toThrow(ServiceUnavailableError);
    expect(mockRevokeSessionFamilyUseCase.execute).not.toHaveBeenCalled();
  });

  it('maps a database pool acquisition timeout to service unavailable', async () => {
    mockPrepareSessionRotationUseCase.execute.mockRejectedValue(
      new UnexpectedSessionsError(
        new Error('timeout exceeded when trying to connect'),
      ),
    );

    await expect(
      useCase.execute(new RefreshTokenCommand(opaqueToken)),
    ).rejects.toThrow(ServiceUnavailableError);
    expect(mockRevokeSessionFamilyUseCase.execute).not.toHaveBeenCalled();
  });

  it('keeps non-database rotation failures as unexpected errors', async () => {
    mockRotateSessionUseCase.execute.mockRejectedValue(
      new UnexpectedSessionsError(new Error('boom')),
    );

    await expect(
      useCase.execute(new RefreshTokenCommand(opaqueToken)),
    ).rejects.toThrow(UnexpectedSessionsError);
  });

  it('revokes an already-revoked token family after the transaction closes', async () => {
    mockPrepareSessionRotationUseCase.execute.mockRejectedValue(
      new RefreshTokenReuseError(),
    );
    mockRevokeSessionFamilyUseCase.execute.mockImplementation(() => {
      expect(mockTransactionActive).toBe(false);
      return Promise.resolve(null);
    });

    await expect(
      useCase.execute(new RefreshTokenCommand(opaqueToken)),
    ).rejects.toThrow(RefreshTokenReuseError);
    expect(mockRevokeSessionFamilyUseCase.execute).toHaveBeenCalledWith(
      new RevokeSessionFamilyCommand(opaqueToken),
    );
  });

  it('should migrate a valid legacy JWT refresh token to an opaque session', async () => {
    mockJwtService.verify.mockReturnValue({ sub: userId, type: 'refresh' });
    mockCreateSessionUseCase.execute.mockResolvedValue({
      refreshToken: 'migrated-refresh-token',
      expiresAt: new Date(),
    });

    const result = await useCase.execute(new RefreshTokenCommand(legacyJwt));

    expect(result.refresh_token).toBe('migrated-refresh-token');
    expect(mockCreateSessionUseCase.execute).toHaveBeenCalled();
    expect(mockPrepareSessionRotationUseCase.execute).not.toHaveBeenCalled();
    expect(mockRotateSessionUseCase.execute).not.toHaveBeenCalled();
  });

  it('rejects legacy refresh tokens after archive and restore', async () => {
    mockJwtService.verify.mockReturnValue({ sub: userId, type: 'refresh' });
    mockLocalPasswordLoginPolicy.assertSessionIssuanceAllowed.mockResolvedValue(
      1,
    );
    await expect(
      useCase.execute(new RefreshTokenCommand(legacyJwt)),
    ).rejects.toThrow(InvalidTokenError);
    expect(mockCreateSessionUseCase.execute).not.toHaveBeenCalled();
  });

  it('should migrate a bare {sub} legacy refresh token', async () => {
    mockJwtService.verify.mockReturnValue({ sub: userId });
    mockCreateSessionUseCase.execute.mockResolvedValue({
      refreshToken: 'migrated',
      expiresAt: new Date(),
    });

    await expect(
      useCase.execute(new RefreshTokenCommand(legacyJwt)),
    ).resolves.toBeDefined();
    expect(mockCreateSessionUseCase.execute).toHaveBeenCalled();
  });

  it('should reject a legacy JWT that is access-shaped (carries email)', async () => {
    mockJwtService.verify.mockReturnValue({ sub: userId, email: 'x@y.z' });

    await expect(
      useCase.execute(new RefreshTokenCommand(legacyJwt)),
    ).rejects.toThrow(InvalidTokenError);
    expect(mockCreateSessionUseCase.execute).not.toHaveBeenCalled();
  });

  it('should reject a legacy JWT typed as a foreign token', async () => {
    mockJwtService.verify.mockReturnValue({ sub: userId, type: 'mfa_pending' });

    await expect(
      useCase.execute(new RefreshTokenCommand(legacyJwt)),
    ).rejects.toThrow(InvalidTokenError);
  });

  it('should wrap a malformed JWT verification failure as InvalidTokenError', async () => {
    mockJwtService.verify.mockImplementation(() => {
      throw new Error('jwt malformed');
    });

    await expect(
      useCase.execute(new RefreshTokenCommand(legacyJwt)),
    ).rejects.toThrow(InvalidTokenError);
  });
});
