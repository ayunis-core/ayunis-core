import {
  createMockContextService,
  aUserContext,
  TEST_ORG_ID,
} from 'src/common/context/testing/context.fixtures';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { SetOrgModelsMemoryAccessUseCase } from './set-org-models-memory-access.use-case';

describe('SetOrgModelsMemoryAccessUseCase', () => {
  function setup(role: UserRole) {
    const repository = { setMemoryAccessForOrg: jest.fn() };
    const useCase = new SetOrgModelsMemoryAccessUseCase(
      repository as never,
      createMockContextService(aUserContext({ role })),
    );
    return { repository, useCase };
  }

  it("applies the admin's answer to their own organization", async () => {
    const { repository, useCase } = setup(UserRole.ADMIN);

    await useCase.execute(true);

    expect(repository.setMemoryAccessForOrg).toHaveBeenCalledWith(
      TEST_ORG_ID,
      true,
    );
  });

  it.each([UserRole.USER, UserRole.MANAGER])(
    "refuses a %s and changes no model's access",
    async (role) => {
      const { repository, useCase } = setup(role);

      await expect(useCase.execute(true)).rejects.toMatchObject({
        statusCode: 403,
      });
      expect(repository.setMemoryAccessForOrg).not.toHaveBeenCalled();
    },
  );
});
