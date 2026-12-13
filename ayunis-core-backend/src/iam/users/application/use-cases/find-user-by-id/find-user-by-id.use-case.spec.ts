import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { FindUserByIdUseCase } from './find-user-by-id.use-case';
import { FindUserByIdQuery } from './find-user-by-id.query';
import { UsersRepository } from 'src/iam/users/application/ports/users.repository.port';
import { User } from 'src/iam/users/domain/user.entity';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import type { UUID } from 'crypto';

describe('FindUserByIdUseCase', () => {
  let useCase: FindUserByIdUseCase;
  let mockUsersRepository: Partial<UsersRepository>;

  beforeAll(async () => {
    mockUsersRepository = {
      findOneById: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FindUserByIdUseCase,
        { provide: UsersRepository, useValue: mockUsersRepository },
      ],
    }).compile();

    useCase = module.get<FindUserByIdUseCase>(FindUserByIdUseCase);
  });
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  it('should find user by ID successfully', async () => {
    const query = new FindUserByIdQuery('user-id' as UUID);
    const mockUser = new User({
      id: 'user-id' as UUID,
      name: 'Test User',
      email: 'test@example.com',
      emailVerified: false,
      passwordHash: 'hash',
      role: UserRole.USER,
      orgId: 'org-id' as UUID,
      hasAcceptedMarketing: false,
    });

    jest.spyOn(mockUsersRepository, 'findOneById').mockResolvedValue(mockUser);

    const result = await useCase.execute(query);

    expect(result).toBe(mockUser);
    expect(mockUsersRepository.findOneById).toHaveBeenCalledWith('user-id');
  });

  it('returns service unavailable when PostgreSQL cannot load the user', async () => {
    jest.spyOn(mockUsersRepository, 'findOneById').mockRejectedValue(
      Object.assign(new Error('connection refused'), {
        code: 'ECONNREFUSED',
      }),
    );

    await expect(
      useCase.execute(new FindUserByIdQuery('user-id' as UUID)),
    ).rejects.toMatchObject({
      code: 'SERVICE_UNAVAILABLE',
      statusCode: 503,
    });
  });
});
