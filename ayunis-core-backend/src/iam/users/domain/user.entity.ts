import type { UserRole } from 'src/common/context/role.object';
import { SystemRole } from 'src/common/context/system-role.enum';
import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import type { Org } from 'src/iam/orgs/domain/org.entity';
import {
  UserEmailMismatchError,
  UserLastSuperAdminError,
  UserNotSuperAdminError,
} from './user.errors';

export class User {
  public id: UUID;
  public email: string;
  public emailVerified: boolean;
  public passwordHash: string | null;
  public role: UserRole;
  public systemRole: SystemRole;
  public orgId: UUID;
  public name: string;
  public hasAcceptedMarketing: boolean;
  public department?: string;
  public lockedAt: Date | null;
  public createdAt: Date;
  public updatedAt: Date;

  constructor(params: {
    id?: UUID;
    email: string;
    emailVerified: boolean;
    passwordHash: string | null;
    role: UserRole;
    systemRole?: SystemRole;
    orgId: UUID;
    org?: Org;
    name: string;
    hasAcceptedMarketing: boolean;
    department?: string;
    lockedAt?: Date | null;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.email = params.email;
    this.emailVerified = params.emailVerified;
    this.passwordHash = params.passwordHash;
    this.role = params.role;
    this.systemRole = params.systemRole ?? SystemRole.CUSTOMER;
    this.orgId = params.orgId;
    this.name = params.name;
    this.hasAcceptedMarketing = params.hasAcceptedMarketing;
    this.department = params.department;
    this.lockedAt = params.lockedAt ?? null;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  isLocked(): boolean {
    return this.lockedAt !== null;
  }

  hasLocalPassword(): this is this & { passwordHash: string } {
    return this.passwordHash !== null;
  }

  setPasswordHash(passwordHash: string): void {
    this.passwordHash = passwordHash;
  }

  rename(name: string): void {
    this.name = name;
  }

  changeRole(role: UserRole): void {
    this.role = role;
  }

  /** A new address has to be confirmed again. Returns whether it changed. */
  changeEmail(email: string): boolean {
    if (email === this.email) return false;
    this.email = email;
    this.emailVerified = false;
    return true;
  }

  confirmEmail(email: string): void {
    if (email !== this.email) throw new UserEmailMismatchError(this.id);
    this.emailVerified = true;
  }

  /** Returns whether the user was promoted, false if already a super admin. */
  promoteToSuperAdmin(): boolean {
    if (this.systemRole === SystemRole.SUPER_ADMIN) return false;
    this.systemRole = SystemRole.SUPER_ADMIN;
    return true;
  }

  assertSuperAdmin(): void {
    if (this.systemRole !== SystemRole.SUPER_ADMIN) {
      throw new UserNotSuperAdminError(this.id);
    }
  }

  demoteFromSuperAdmin(superAdminCount: number): void {
    this.assertSuperAdmin();
    if (superAdminCount <= 1) throw new UserLastSuperAdminError();
    this.systemRole = SystemRole.CUSTOMER;
  }
}
