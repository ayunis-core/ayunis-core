import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';

// Mock the Transactional decorator
jest.mock('@nestjs-cls/transactional', () => ({
  Transactional:
    () => (target: any, propertyName: string, descriptor: PropertyDescriptor) =>
      descriptor,
}));

import { RegisterUserUseCase } from './register-user.use-case';
import {
  InvalidPasswordError,
  UnexpectedAuthenticationError,
} from 'src/iam/authentication/application/authentication.errors';
import { RegisterUserCommand } from './register-user.command';
import { CreateAdminUserUseCase } from 'src/iam/users/application/use-cases/create-admin-user/create-admin-user.use-case';
import { IsValidPasswordUseCase } from 'src/iam/users/application/use-cases/is-valid-password/is-valid-password.use-case';
import { CreateOrgUseCase } from 'src/iam/orgs/application/use-cases/create-org/create-org.use-case';
import { UserEmailProviderBlacklistedError } from 'src/iam/users/application/users.errors';
import { User } from 'src/iam/users/domain/user.entity';
import { UserRole } from 'src/common/context/role.object';
import { Org } from 'src/iam/orgs/domain/org.entity';
import { ActiveUser } from 'src/iam/authentication/domain/active-user.entity';
import type { UUID } from 'crypto';
import { CreateLegalAcceptanceUseCase } from 'src/iam/legal-acceptances/application/use-cases/create-legal-acceptance/create-legal-acceptance.use-case';
import { SendConfirmationEmailUseCase } from 'src/iam/users/application/use-cases/send-confirmation-email/send-confirmation-email.use-case';
import { CreateTrialUseCase } from 'src/iam/trials/application/use-cases/create-trial/create-trial.use-case';
import { ConfigService } from '@nestjs/config';
import { FindUserByEmailUseCase } from 'src/iam/users/application/use-cases/find-user-by-email/find-user-by-email.use-case';

describe('RegisterUserUseCase', () => {
  let useCase: RegisterUserUseCase;
  let mockCreateAdminUserUseCase: Partial<CreateAdminUserUseCase>;
  let mockIsValidPasswordUseCase: Partial<IsValidPasswordUseCase>;
  let mockCreateOrgUseCase: Partial<CreateOrgUseCase>;
  let mockFindUserByEmailUseCase: Partial<FindUserByEmailUseCase>;
  let mockSendConfirmationEmailUseCase: { execute: jest.Mock };
  let mockConfigService: { get: jest.Mock };
  const defaultConfig = (key: string): unknown =>
    key === 'auth.emailProviderBlacklist' ? ['gmail'] : false;

  beforeAll(async () => {
    mockCreateAdminUserUseCase = {
      execute: jest.fn(),
    };
    mockIsValidPasswordUseCase = {
      execute: jest.fn(),
    };
    mockCreateOrgUseCase = {
      execute: jest.fn(),
    };
    mockFindUserByEmailUseCase = {
      execute: jest.fn(),
    };
    mockSendConfirmationEmailUseCase = {
      execute: jest.fn(),
    };
    mockConfigService = {
      get: jest.fn().mockImplementation(defaultConfig),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RegisterUserUseCase,
        {
          provide: FindUserByEmailUseCase,
          useValue: mockFindUserByEmailUseCase,
        },
        {
          provide: CreateAdminUserUseCase,
          useValue: mockCreateAdminUserUseCase,
        },
        {
          provide: IsValidPasswordUseCase,
          useValue: mockIsValidPasswordUseCase,
        },
        { provide: CreateOrgUseCase, useValue: mockCreateOrgUseCase },
        {
          provide: CreateLegalAcceptanceUseCase,
          useValue: { execute: jest.fn() },
        },
        {
          provide: SendConfirmationEmailUseCase,
          useValue: mockSendConfirmationEmailUseCase,
        },
        { provide: CreateTrialUseCase, useValue: { execute: jest.fn() } },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    useCase = module.get<RegisterUserUseCase>(RegisterUserUseCase);
  });
  beforeEach(() => {
    jest.clearAllMocks();
    mockConfigService.get.mockImplementation(defaultConfig);
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  it('should register user successfully', async () => {
    const command = new RegisterUserCommand({
      userName: 'test',
      email: 'test@example.com',
      password: 'validPassword123',
      orgName: 'Test Org',
      hasAcceptedMarketing: false,
    });
    const mockOrg = new Org({ id: 'org-id' as UUID, name: 'Test Org' });
    const mockUser = new User({
      id: 'user-id' as UUID,
      email: 'test@example.com',
      emailVerified: false,
      passwordHash: 'hashedPassword',
      role: UserRole.ADMIN,
      orgId: 'org-id' as UUID,
      name: 'test',
      hasAcceptedMarketing: false,
    });

    jest.spyOn(mockIsValidPasswordUseCase, 'execute').mockResolvedValue(true);
    jest.spyOn(mockCreateOrgUseCase, 'execute').mockResolvedValue(mockOrg);
    jest
      .spyOn(mockCreateAdminUserUseCase, 'execute')
      .mockResolvedValue(mockUser);

    const result = await useCase.execute(command);

    expect(result).toBeInstanceOf(ActiveUser);
    expect(result.id).toBe(mockUser.id);
    expect(result.email).toBe(mockUser.email);
    expect(result.role).toBe(mockUser.role);
    expect(result.orgId).toBe(mockUser.orgId);
    expect(mockIsValidPasswordUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ password: 'validPassword123' }),
    );
    expect(mockCreateOrgUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Test Org' }),
    );
    expect(mockCreateAdminUserUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'test@example.com',
        password: 'validPassword123',
        orgId: 'org-id',
      }),
    );
  });

  it('should pass department to create-admin-user command', async () => {
    const command = new RegisterUserCommand({
      userName: 'test',
      email: 'dept@example.com',
      password: 'validPassword123',
      orgName: 'Test Org',
      hasAcceptedMarketing: false,
      department: 'bauamt',
    });
    const mockOrg = new Org({ id: 'org-id' as UUID, name: 'Test Org' });
    const mockUser = new User({
      id: 'user-id' as UUID,
      email: 'dept@example.com',
      emailVerified: false,
      passwordHash: 'hashedPassword',
      role: UserRole.ADMIN,
      orgId: 'org-id' as UUID,
      name: 'test',
      hasAcceptedMarketing: false,
    });

    jest.spyOn(mockIsValidPasswordUseCase, 'execute').mockResolvedValue(true);
    jest.spyOn(mockCreateOrgUseCase, 'execute').mockResolvedValue(mockOrg);
    jest
      .spyOn(mockCreateAdminUserUseCase, 'execute')
      .mockResolvedValue(mockUser);

    await useCase.execute(command);

    expect(mockCreateAdminUserUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ department: 'bauamt' }),
    );
  });

  it('should throw InvalidPasswordError for invalid password', async () => {
    const command = new RegisterUserCommand({
      userName: 'test',
      email: 'test@example.com',
      password: 'weak',
      orgName: 'Test Org',
      hasAcceptedMarketing: false,
    });

    jest.spyOn(mockIsValidPasswordUseCase, 'execute').mockResolvedValue(false);

    await expect(useCase.execute(command)).rejects.toThrow(
      InvalidPasswordError,
    );
  });

  it('creates no organization when the email provider is blocked', async () => {
    const command = new RegisterUserCommand({
      userName: 'test',
      email: 'test@Gmail.com',
      password: 'validPassword123',
      orgName: 'Test Org',
      hasAcceptedMarketing: false,
    });

    jest.spyOn(mockIsValidPasswordUseCase, 'execute').mockResolvedValue(true);

    await expect(useCase.execute(command)).rejects.toThrow(
      UserEmailProviderBlacklistedError,
    );
    expect(mockCreateOrgUseCase.execute).not.toHaveBeenCalled();
  });

  it('should throw AuthenticationFailedError for unexpected errors', async () => {
    const command = new RegisterUserCommand({
      userName: 'test',
      email: 'test@example.com',
      password: 'validPassword123',
      orgName: 'Test Org',
      hasAcceptedMarketing: false,
    });

    jest.spyOn(mockIsValidPasswordUseCase, 'execute').mockResolvedValue(true);
    jest
      .spyOn(mockCreateOrgUseCase, 'execute')
      .mockRejectedValue(new Error('Database error'));

    await expect(useCase.execute(command)).rejects.toThrow(
      UnexpectedAuthenticationError,
    );
  });

  it('completes registration when confirmation email delivery fails', async () => {
    const command = new RegisterUserCommand({
      userName: 'test',
      email: 'test@example.com',
      password: 'validPassword123',
      orgName: 'Test Org',
      hasAcceptedMarketing: false,
    });
    const mockOrg = new Org({ id: 'org-id' as UUID, name: 'Test Org' });
    const mockUser = new User({
      id: 'user-id' as UUID,
      email: 'test@example.com',
      emailVerified: false,
      passwordHash: 'hashedPassword',
      role: UserRole.ADMIN,
      orgId: 'org-id' as UUID,
      name: 'test',
      hasAcceptedMarketing: false,
    });

    mockConfigService.get.mockImplementation((key: string) =>
      key === 'emails.hasConfig' ? true : defaultConfig(key),
    );
    jest.spyOn(mockIsValidPasswordUseCase, 'execute').mockResolvedValue(true);
    jest.spyOn(mockCreateOrgUseCase, 'execute').mockResolvedValue(mockOrg);
    jest
      .spyOn(mockCreateAdminUserUseCase, 'execute')
      .mockResolvedValue(mockUser);
    mockSendConfirmationEmailUseCase.execute.mockRejectedValue(
      new Error('SMTP unavailable'),
    );

    await expect(useCase.execute(command)).resolves.toEqual(
      expect.objectContaining({ id: mockUser.id }),
    );
  });
});
