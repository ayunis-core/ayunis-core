import type { UUID } from 'crypto';
import type { UserRole } from 'src/common/context/role.object';
import type { Permission } from 'src/iam/permissions/domain/value-objects/permission.enum';

export class UpdateRolePermissionsCommand {
  constructor(
    public readonly orgId: UUID,
    public readonly role: UserRole,
    public readonly permissions: Permission[],
  ) {}
}
