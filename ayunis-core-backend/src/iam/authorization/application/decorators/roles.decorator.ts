import { SetMetadata } from '@nestjs/common';
import type { UserRole as RolesEnum } from 'src/common/context/role.object';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: RolesEnum[]) => SetMetadata(ROLES_KEY, roles);
