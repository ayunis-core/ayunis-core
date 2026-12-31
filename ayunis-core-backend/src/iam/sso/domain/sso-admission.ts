import { UserRole } from 'src/common/context/role.object';
import {
  SsoInviteExpiredError,
  SsoJitProvisioningDisabledError,
} from 'src/iam/sso/domain/sso.errors';

export interface SsoAdmission {
  role: UserRole;
  needsFreeSeat: boolean;
}

export function decideSsoAdmission(facts: {
  invite: { role: UserRole; expired: boolean } | null;
  jitProvisioningEnabled: boolean;
}): SsoAdmission {
  const { invite, jitProvisioningEnabled } = facts;
  // An expired invite must not be bypassed through JIT, which would ignore the
  // role it assigns.
  if (invite?.expired) throw new SsoInviteExpiredError();
  // A pending invite already holds a seat.
  if (invite) return { role: invite.role, needsFreeSeat: false };
  if (!jitProvisioningEnabled) throw new SsoJitProvisioningDisabledError();
  return { role: UserRole.USER, needsFreeSeat: true };
}
