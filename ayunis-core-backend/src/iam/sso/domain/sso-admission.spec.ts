import { UserRole } from 'src/common/context/role.object';
import { decideSsoAdmission } from 'src/iam/sso/domain/sso-admission';

describe(decideSsoAdmission.name, () => {
  it('admits an invited person while JIT provisioning is disabled', () => {
    expect(
      decideSsoAdmission({
        invite: { role: UserRole.MANAGER, expired: false },
        jitProvisioningEnabled: false,
      }),
    ).toEqual({ role: UserRole.MANAGER, needsFreeSeat: false });
  });
});
