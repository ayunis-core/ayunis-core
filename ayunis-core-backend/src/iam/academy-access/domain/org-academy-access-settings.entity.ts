import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import { AcademyAccessMode } from './value-objects/academy-access-mode.enum';

export interface AcademyAccessEvaluation {
  readonly mode: AcademyAccessMode;
  /** Whether the gate applies at all — false for unrestricted orgs and orgs without the add-on. */
  readonly required: boolean;
  readonly allowed: boolean;
  readonly completedAt: Date | null;
  readonly expiresAt: Date | null;
}

export class OrgAcademyAccessSettings {
  id: UUID;
  orgId: UUID;
  mode: AcademyAccessMode;
  createdAt: Date;
  updatedAt: Date;

  constructor(params: {
    id?: UUID;
    orgId: UUID;
    mode?: AcademyAccessMode;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.orgId = params.orgId;
    // No row means no gate, so existing orgs are unaffected by the migration.
    this.mode = params.mode ?? AcademyAccessMode.UNRESTRICTED;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  requiresCertificate(): boolean {
    return this.mode !== AcademyAccessMode.UNRESTRICTED;
  }

  requiresRenewal(): boolean {
    return this.mode === AcademyAccessMode.REQUIRED_ANNUALLY;
  }

  /**
   * An org without the academy add-on cannot take the certificate at all, so
   * gating on it would lock them out with no way forward.
   */
  isGated(addonActive: boolean): boolean {
    return this.requiresCertificate() && addonActive;
  }

  ungated(): AcademyAccessEvaluation {
    return {
      mode: this.mode,
      required: false,
      allowed: true,
      completedAt: null,
      expiresAt: null,
    };
  }

  /** The decision for a member of an org the gate applies to (`isGated`). */
  evaluateCompletion(
    {
      completedAt,
      expiresAt,
    }: { readonly completedAt: Date | null; readonly expiresAt: Date | null },
    now: Date,
  ): AcademyAccessEvaluation {
    const unexpired = expiresAt !== null && expiresAt.getTime() > now.getTime();
    return {
      mode: this.mode,
      required: true,
      allowed: completedAt !== null && (!this.requiresRenewal() || unexpired),
      completedAt,
      // Only annual orgs act on expiry; surfacing it elsewhere would suggest a
      // deadline that does not exist.
      expiresAt: this.requiresRenewal() ? expiresAt : null,
    };
  }
}
