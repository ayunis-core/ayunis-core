import type { UUID } from 'crypto';
import type { UserRole } from 'src/common/context/role.object';

export class UpdateUserRoleCommand {
  constructor(
    public readonly userId: UUID,
    public readonly newRole: UserRole,
  ) {}
}
