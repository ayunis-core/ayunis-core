import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import {
  getFromUserContext,
  getFromStore,
} from 'src/common/context/testing/context.fixtures';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { FindOrgByIdUseCase } from 'src/iam/orgs/application/use-cases/find-org-by-id/find-org-by-id.use-case';
import { ContextService } from 'src/common/context/services/context.service';
import { Org } from 'src/iam/orgs/domain/org.entity';
import { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';
import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { GetUserUsageUseCase } from './get-user-usage.use-case';
import { GetUserUsageQuery } from './get-user-usage.query';
import { UsageRepository } from 'src/domain/usage/application/ports/usage.repository.port';
import {
  InvalidDateRangeError,
  InvalidPaginationError,
} from 'src/domain/usage/application/usage.errors';
import { Paginated } from 'src/common/pagination';
import { UserUsageItem } from 'src/domain/usage/domain/user-usage-item.entity';
import type { UserUsageResult } from 'src/domain/usage/application/models/user-usage-result.model';
import type { UUID } from 'crypto';
import { UsageConstants } from 'src/domain/usage/domain/value-objects/usage.constants';

function mockUserUsageResult(
  users: Paginated<UserUsageItem>,
  totalCredits = 0,
): UserUsageResult {
  return { users, totalCredits };
}

describe('GetUserUsageUseCase', () => {
  let useCase: GetUserUsageUseCase;
  let mockUsageRepository: Partial<UsageRepository>;

  const findOrg = { execute: jest.fn() };
  const context = { get: jest.fn() };
  const orgId = 'org-id' as UUID;

  beforeAll(async () => {
    mockUsageRepository = {
      getUserUsage: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetUserUsageUseCase,
        { provide: FindOrgByIdUseCase, useValue: findOrg },
        { provide: ContextService, useValue: context },
        { provide: UsageRepository, useValue: mockUsageRepository },
      ],
    }).compile();

    useCase = module.get<GetUserUsageUseCase>(GetUserUsageUseCase);
  });
  beforeEach(() => {
    jest.clearAllMocks();
    findOrg.execute.mockResolvedValue(
      new Org({ id: orgId, name: 'Stadt Leverkusen' }),
    );
    context.get.mockImplementation(
      getFromUserContext({ orgId, role: UserRole.ADMIN }),
    );
  });

  it('denies organisation admins individual usage when hidden', async () => {
    findOrg.execute.mockResolvedValue({ hideIndividualUsage: true });
    await expect(
      useCase.execute(new GetUserUsageQuery({ organizationId: orgId })),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it('allows super admins to read a hidden organisation report', async () => {
    findOrg.execute.mockResolvedValue({ hideIndividualUsage: true });
    context.get.mockImplementation(
      getFromUserContext({
        orgId,
        role: UserRole.ADMIN,
        systemRole: SystemRole.SUPER_ADMIN,
      }),
    );
    mockUsageRepository.getUserUsage = jest
      .fn()
      .mockResolvedValue({ users: { data: [] }, totalCredits: 25 });
    await expect(
      useCase.execute(new GetUserUsageQuery({ organizationId: orgId })),
    ).resolves.toMatchObject({ totalCredits: 25 });
  });

  it('rejects another organisation even when individual usage is visible', async () => {
    context.get.mockImplementation(
      getFromUserContext({ orgId: 'other-org' as UUID, role: UserRole.ADMIN }),
    );
    await expect(
      useCase.execute(new GetUserUsageQuery({ organizationId: orgId })),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it('rejects a non-user principal even with an organisation in context', async () => {
    context.get.mockImplementation(getFromStore({ orgId }));
    await expect(
      useCase.execute(new GetUserUsageQuery({ organizationId: orgId })),
    ).rejects.toThrow(UnauthorizedAccessError);
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('successful execution', () => {
    it('should return user usage data', async () => {
      const userId = 'user-id' as UUID;

      const mockResult = mockUserUsageResult(
        new Paginated<UserUsageItem>({
          data: [
            new UserUsageItem({
              userId,
              userName: 'Test User',
              userEmail: 'test@example.com',
              credits: 100,
              requests: 5,
              lastActivity: new Date(),
              isActive: true,
            }),
          ],
          limit: 50,
          offset: 0,
          total: 1,
        }),
        100,
      );

      jest
        .spyOn(mockUsageRepository, 'getUserUsage')
        .mockResolvedValue(mockResult);

      const query = new GetUserUsageQuery({ organizationId: orgId });

      const result = await useCase.execute(query);

      expect(result).toBeDefined();
      expect(result.users.data).toHaveLength(1);
      expect(result.users.data[0].userId).toBe(userId);
      expect(result.users.data[0].isActive).toBe(true);
      expect(result.totalCredits).toBe(100);
    });
  });

  describe('date range validation', () => {
    it('should throw InvalidDateRangeError when only startDate is provided', async () => {
      const query = new GetUserUsageQuery({
        organizationId: orgId,
        startDate: new Date('2024-01-01'),
      });

      await expect(useCase.execute(query)).rejects.toThrow(
        InvalidDateRangeError,
      );
    });

    it('should throw InvalidDateRangeError when only endDate is provided', async () => {
      const query = new GetUserUsageQuery({
        organizationId: orgId,
        endDate: new Date('2024-01-31'),
      });

      await expect(useCase.execute(query)).rejects.toThrow(
        InvalidDateRangeError,
      );
    });

    it('should throw InvalidDateRangeError when start date is after end date', async () => {
      const startDate = new Date('2024-01-31');
      const endDate = new Date('2024-01-01');
      const query = new GetUserUsageQuery({
        organizationId: orgId,
        startDate,
        endDate,
      });

      await expect(useCase.execute(query)).rejects.toThrow(
        InvalidDateRangeError,
      );
    });

    it('should throw InvalidDateRangeError when start date is in the future', async () => {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() + 1);
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + 2);
      const query = new GetUserUsageQuery({
        organizationId: orgId,
        startDate,
        endDate,
      });

      await expect(useCase.execute(query)).rejects.toThrow(
        InvalidDateRangeError,
      );
    });

    it('should throw InvalidDateRangeError when date range exceeds 730 days', async () => {
      const startDate = new Date('2022-01-01');
      const endDate = new Date('2024-12-31'); // More than 2 years
      const query = new GetUserUsageQuery({
        organizationId: orgId,
        startDate,
        endDate,
      });

      await expect(useCase.execute(query)).rejects.toThrow(
        InvalidDateRangeError,
      );
    });

    it('should accept valid date range', async () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');
      const query = new GetUserUsageQuery({
        organizationId: orgId,
        startDate,
        endDate,
      });

      jest.spyOn(mockUsageRepository, 'getUserUsage').mockResolvedValue(
        mockUserUsageResult(
          new Paginated<UserUsageItem>({
            data: [],
            limit: 50,
            offset: 0,
            total: 0,
          }),
        ),
      );

      await expect(useCase.execute(query)).resolves.toBeDefined();
    });
  });

  describe('pagination validation', () => {
    it('should throw InvalidPaginationError when limit is zero', async () => {
      const query = new GetUserUsageQuery({
        organizationId: orgId,
        limit: 0,
        offset: 0,
      });

      await expect(useCase.execute(query)).rejects.toThrow(
        InvalidPaginationError,
      );
    });

    it('should throw InvalidPaginationError when limit is negative', async () => {
      const query = new GetUserUsageQuery({
        organizationId: orgId,
        limit: -1,
        offset: 0,
      });

      await expect(useCase.execute(query)).rejects.toThrow(
        InvalidPaginationError,
      );
    });

    it('should throw InvalidPaginationError when limit exceeds maximum', async () => {
      const query = new GetUserUsageQuery({
        organizationId: orgId,
        limit: UsageConstants.MAX_USER_USAGE_LIMIT + 1,
        offset: 0,
      });

      await expect(useCase.execute(query)).rejects.toThrow(
        InvalidPaginationError,
      );
    });

    it('should throw InvalidPaginationError when offset is negative', async () => {
      const query = new GetUserUsageQuery({
        organizationId: orgId,
        limit: 50,
        offset: -1,
      });

      await expect(useCase.execute(query)).rejects.toThrow(
        InvalidPaginationError,
      );
    });

    it('should accept valid pagination', async () => {
      const query = new GetUserUsageQuery({
        organizationId: orgId,
        limit: 50,
        offset: 0,
      });

      jest.spyOn(mockUsageRepository, 'getUserUsage').mockResolvedValue(
        mockUserUsageResult(
          new Paginated<UserUsageItem>({
            data: [],
            limit: 50,
            offset: 0,
            total: 0,
          }),
        ),
      );

      await expect(useCase.execute(query)).resolves.toBeDefined();
    });
  });

  describe('sort validation', () => {
    it('should throw InvalidPaginationError for invalid sort field', async () => {
      const query = new GetUserUsageQuery({
        organizationId: orgId,
        sortBy: 'invalid' as never,
      });

      await expect(useCase.execute(query)).rejects.toThrow(
        InvalidPaginationError,
      );
    });

    it('should throw InvalidPaginationError for invalid sort order', async () => {
      const query = new GetUserUsageQuery({
        organizationId: orgId,
        sortBy: 'credits',
        sortOrder: 'invalid' as never,
      });

      await expect(useCase.execute(query)).rejects.toThrow(
        InvalidPaginationError,
      );
    });

    it('should accept valid sort parameters', async () => {
      const query = new GetUserUsageQuery({
        organizationId: orgId,
        sortBy: 'credits',
        sortOrder: 'desc',
      });

      jest.spyOn(mockUsageRepository, 'getUserUsage').mockResolvedValue(
        mockUserUsageResult(
          new Paginated<UserUsageItem>({
            data: [],
            limit: 50,
            offset: 0,
            total: 0,
          }),
        ),
      );

      await expect(useCase.execute(query)).resolves.toBeDefined();
    });
  });
});
