import { EntitySchema } from 'typeorm';
import { MfaRecoveryCodeRecord } from 'src/iam/mfa/infrastructure/persistence/local/schema/mfa-recovery-code.record';
import { UserTotpRecord } from 'src/iam/mfa/infrastructure/persistence/local/schema/user-totp.record';

// The MFA tables without their foreign keys, so an integration spec doesn't
// have to create users and orgs.
export const userTotpSchema = new EntitySchema<UserTotpRecord>({
  name: 'UserTotpRecord',
  target: UserTotpRecord,
  tableName: 'user_totps',
  columns: {
    id: { type: 'uuid', primary: true },
    userId: { type: 'uuid', unique: true },
    encryptedSecret: { type: String },
    confirmedAt: { type: 'timestamptz', nullable: true },
    failedAttempts: { type: Number, default: 0 },
    lockedUntil: { type: 'timestamptz', nullable: true },
    lastUsedCounter: { type: Number, nullable: true },
    createdAt: { type: 'timestamptz', createDate: true },
    updatedAt: { type: 'timestamptz', updateDate: true },
  },
});

export const mfaRecoveryCodeSchema = new EntitySchema<MfaRecoveryCodeRecord>({
  name: 'MfaRecoveryCodeRecord',
  target: MfaRecoveryCodeRecord,
  tableName: 'mfa_recovery_codes',
  columns: {
    id: { type: 'uuid', primary: true },
    userId: { type: 'uuid' },
    codeHash: { type: String },
    usedAt: { type: 'timestamptz', nullable: true },
    createdAt: { type: 'timestamptz', createDate: true },
    updatedAt: { type: 'timestamptz', updateDate: true },
  },
});
