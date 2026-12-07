import {
  createMockContextService,
  aUserContext,
  TEST_ORG_ID,
} from 'src/common/context/testing/context.fixtures';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { MarkOrgSetupCompletedUseCase } from './mark-org-setup-completed.use-case';

describe('MarkOrgSetupCompletedUseCase', () => {
  function setup(role: UserRole, completed = true) {
    const orgs = { markSetupCompleted: jest.fn().mockResolvedValue(completed) };
    const useCase = new MarkOrgSetupCompletedUseCase(
      orgs as never,
      createMockContextService(aUserContext({ role })),
    );
    return { orgs, useCase };
  }

  it("completes the admin's own organization", async () => {
    const { orgs, useCase } = setup(UserRole.ADMIN);

    await expect(useCase.execute()).resolves.toBeUndefined();
    expect(orgs.markSetupCompleted).toHaveBeenCalledWith(TEST_ORG_ID);
  });

  it.each([UserRole.USER, UserRole.MANAGER])(
    'refuses a %s and leaves the organization not set up',
    async (role) => {
      const { orgs, useCase } = setup(role);

      await expect(useCase.execute()).rejects.toMatchObject({
        statusCode: 403,
      });
      expect(orgs.markSetupCompleted).not.toHaveBeenCalled();
    },
  );

  it('tells a second admin that the setup is already completed', async () => {
    const { useCase } = setup(UserRole.ADMIN, false);

    await expect(useCase.execute()).rejects.toMatchObject({
      code: 'ORG_SETUP_ALREADY_COMPLETED',
      statusCode: 409,
    });
  });
});
