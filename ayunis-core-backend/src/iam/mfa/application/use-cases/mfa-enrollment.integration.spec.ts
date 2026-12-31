import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import type { ContextService } from 'src/common/context/services/context.service';
import type { CompareHashUseCase } from 'src/iam/hashing/application/use-cases/compare-hash/compare-hash.use-case';
import type { CompareHashCommand } from 'src/iam/hashing/application/use-cases/compare-hash/compare-hash.command';
import type { HashTextUseCase } from 'src/iam/hashing/application/use-cases/hash-text/hash-text.use-case';
import type { HashTextCommand } from 'src/iam/hashing/application/use-cases/hash-text/hash-text.command';
import {
  InvalidMfaCodeError,
  MfaLockedError,
  MfaNotEnabledError,
  UnexpectedMfaError,
} from 'src/iam/mfa/application/mfa.errors';
import type { OrgMfaRequirementsRepository } from 'src/iam/mfa/application/ports/org-mfa-requirements.repository.port';
import type { TotpSecretEncryptionPort } from 'src/iam/mfa/application/ports/totp-secret-encryption.port';
import type { TotpPort } from 'src/iam/mfa/application/ports/totp.port';
import { ConfirmTotpCommand } from 'src/iam/mfa/application/use-cases/confirm-totp/confirm-totp.command';
import { ConfirmTotpUseCase } from 'src/iam/mfa/application/use-cases/confirm-totp/confirm-totp.use-case';
import { DisableMfaCommand } from 'src/iam/mfa/application/use-cases/disable-mfa/disable-mfa.command';
import { DisableMfaUseCase } from 'src/iam/mfa/application/use-cases/disable-mfa/disable-mfa.use-case';
import { ResetUserMfaCommand } from 'src/iam/mfa/application/use-cases/reset-user-mfa/reset-user-mfa.command';
import { ResetUserMfaUseCase } from 'src/iam/mfa/application/use-cases/reset-user-mfa/reset-user-mfa.use-case';
import { SetupTotpCommand } from 'src/iam/mfa/application/use-cases/setup-totp/setup-totp.command';
import { SetupTotpUseCase } from 'src/iam/mfa/application/use-cases/setup-totp/setup-totp.use-case';
import { VerifyMfaCodeCommand } from 'src/iam/mfa/application/use-cases/verify-mfa-code/verify-mfa-code.command';
import { VerifyMfaCodeUseCase } from 'src/iam/mfa/application/use-cases/verify-mfa-code/verify-mfa-code.use-case';
import {
  MAX_FAILED_ATTEMPTS,
  RECOVERY_CODE_COUNT,
} from 'src/iam/mfa/domain/mfa.constants';
import { MfaAlreadyEnabledError } from 'src/iam/mfa/domain/mfa.errors';
import { LocalMfaRecoveryCodesRepository } from 'src/iam/mfa/infrastructure/persistence/local/local-mfa-recovery-codes.repository';
import { LocalUserTotpsRepository } from 'src/iam/mfa/infrastructure/persistence/local/local-user-totps.repository';
import { MfaRecoveryCodeRecord } from 'src/iam/mfa/infrastructure/persistence/local/schema/mfa-recovery-code.record';
import { UserTotpRecord } from 'src/iam/mfa/infrastructure/persistence/local/schema/user-totp.record';
import {
  mfaRecoveryCodeSchema,
  userTotpSchema,
} from 'src/iam/mfa/testing/mfa-schema.fixtures';
import type { FindUserByIdUseCase } from 'src/iam/users/application/use-cases/find-user-by-id/find-user-by-id.use-case';
import { aUser } from 'src/iam/users/testing/user.fixtures';

describe('MFA enrollment transitions', () => {
  const schemaName = `ayc_1493_${randomUUID().replaceAll('-', '')}`;
  let dataSource: DataSource;
  let txHost: TransactionHost<TransactionalAdapterTypeOrm>;
  let mfa: ReturnType<typeof createMfa>;
  let userId: UUID;

  beforeAll(async () => {
    dataSource = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema: schemaName,
      applicationName: schemaName,
      entities: [userTotpSchema, mfaRecoveryCodeSchema],
      migrations: [],
      migrationsRun: false,
      poolSize: 5,
    });
    await dataSource.initialize();
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.createSchema(schemaName, true);
    await queryRunner.release();
    await dataSource.synchronize();
    const adapter = new TransactionalAdapterTypeOrm({
      dataSourceToken: DataSource,
    });
    txHost = new TransactionHost<TransactionalAdapterTypeOrm>({
      ...adapter.optionsFactory(dataSource),
      connectionName: undefined,
      enableTransactionProxy: false,
      defaultTxOptions: {},
      extraProviderTokens: [],
    });
  }, 30_000);

  beforeEach(() => {
    userId = randomUUID();
    mfa = createMfa(userId, txHost);
  });

  afterAll(async () => {
    if (!dataSource.isInitialized) return;
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.dropSchema(schemaName, true, true);
    await queryRunner.release();
    await dataSource.destroy();
  }, 30_000);

  describe('concurrent requests of one user', () => {
    it('does not hand out recovery codes for an enrollment a late setup replaces', async () => {
      const first = await mfa.setup();
      const encryption = pauseBefore(mfa.encryption, 'encrypt');

      const setup = mfa.setup();
      await encryption.reached;
      const confirmation = mfa.confirm(codeFor(first.secret));
      await settledOrWaitingForLock(confirmation);
      encryption.release();

      const { secret } = await setup;
      await expect(confirmation).rejects.toThrow(InvalidMfaCodeError);
      expect(await storedMfa()).toEqual({
        secret,
        confirmed: false,
        recoveryCodes: [],
      });
    });

    it('rejects a setup that arrives while the enrollment is being confirmed', async () => {
      const { secret } = await mfa.setup();
      const issuing = pauseBefore(mfa.recoveryCodes, 'replaceForUser');

      const confirmation = mfa.confirm(codeFor(secret));
      await issuing.reached;
      const setup = mfa.setup();
      await settledOrWaitingForLock(setup);
      issuing.release();

      const recoveryCodes = await confirmation;
      await expect(setup).rejects.toThrow(MfaAlreadyEnabledError);
      expect(await storedMfa()).toEqual(confirmedWith(secret, recoveryCodes));
    });

    it('leaves one pending enrollment when two first setups overlap', async () => {
      const encryption = pauseBefore(mfa.encryption, 'encrypt');

      const early = mfa.setup();
      await encryption.reached;
      const late = mfa.setup();
      await settledOrWaitingForLock(late);
      encryption.release();

      await early;
      const { secret } = await late;
      expect(await storedMfa()).toEqual({
        secret,
        confirmed: false,
        recoveryCodes: [],
      });
    });

    it('lets one of two confirmations win and keeps its recovery codes', async () => {
      const { secret } = await mfa.setup();
      const issuing = pauseBefore(mfa.recoveryCodes, 'replaceForUser');

      const winner = mfa.confirm(codeFor(secret));
      await issuing.reached;
      const loser = mfa.confirm(codeFor(secret));
      await settledOrWaitingForLock(loser);
      issuing.release();

      const recoveryCodes = await winner;
      await expect(loser).rejects.toThrow(MfaAlreadyEnabledError);
      expect(await storedMfa()).toEqual(confirmedWith(secret, recoveryCodes));
    });

    it('does not bring an enrollment back that an admin resets during confirmation', async () => {
      const { secret } = await mfa.setup();
      const issuing = pauseBefore(mfa.recoveryCodes, 'replaceForUser');

      const confirmation = mfa.confirm(codeFor(secret));
      await issuing.reached;
      const reset = mfa.reset();
      await settledOrWaitingForLock(reset);
      issuing.release();

      await Promise.all([confirmation, reset]);
      expect(await storedMfa()).toBeNull();
    });

    it('rejects a confirmation that arrives during an admin reset', async () => {
      const { secret } = await mfa.setup();
      const deletion = pauseBefore(mfa.userTotps, 'deleteByUserId');

      const reset = mfa.reset();
      await deletion.reached;
      const confirmation = mfa.confirm(codeFor(secret));
      await settledOrWaitingForLock(confirmation);
      deletion.release();

      await reset;
      await expect(confirmation).rejects.toThrow(MfaNotEnabledError);
      expect(await storedMfa()).toBeNull();
    });

    it('does not let disabling remove an enrollment confirmed after the code check', async () => {
      const old = await mfa.setup();
      await mfa.confirm(codeFor(old.secret));
      const deletion = pauseBefore(mfa.recoveryCodes, 'deleteByUserId');

      const disable = mfa.disable(codeFor(old.secret));
      await deletion.reached;
      const reEnrollment = (async () => {
        await mfa.reset();
        const { secret } = await mfa.setup();
        return { secret, codes: await mfa.confirm(codeFor(secret)) };
      })();
      await settledOrWaitingForLock(reEnrollment);
      deletion.release();

      await disable;
      const { secret, codes } = await reEnrollment;
      expect(await storedMfa()).toEqual(confirmedWith(secret, codes));
    });

    it('does not deadlock when a login uses a recovery code while MFA is disabled', async () => {
      const { secret } = await mfa.setup();
      const [recoveryCode] = await mfa.confirm(codeFor(secret));
      const clearing = pauseBefore(mfa.userTotps, 'resetFailures');

      const login = txHost.withTransaction(() => mfa.verify(recoveryCode));
      await clearing.reached;
      const disable = mfa.disable(codeFor(secret));
      await settledOrWaitingForLock(disable);
      clearing.release();

      await Promise.all([login, disable]);
      expect(await storedMfa()).toBeNull();
    });
  });

  describe('failure part-way through a transition', () => {
    const failure = new Error('connection lost');

    it('issues no recovery codes when the confirmation cannot be saved', async () => {
      const { secret } = await mfa.setup();
      jest.spyOn(mfa.userTotps, 'upsert').mockRejectedValueOnce(failure);

      await expect(mfa.confirm(codeFor(secret))).rejects.toThrow(
        UnexpectedMfaError,
      );
      expect(await storedMfa()).toEqual({
        secret,
        confirmed: false,
        recoveryCodes: [],
      });

      const recoveryCodes = await mfa.confirm(codeFor(secret));
      expect(await storedMfa()).toEqual(confirmedWith(secret, recoveryCodes));
    });

    it('keeps the enrollment and its recovery codes when a reset fails', async () => {
      const { secret } = await mfa.setup();
      const recoveryCodes = await mfa.confirm(codeFor(secret));
      jest
        .spyOn(mfa.userTotps, 'deleteByUserId')
        .mockRejectedValueOnce(failure);

      await expect(mfa.reset()).rejects.toThrow(UnexpectedMfaError);
      expect(await storedMfa()).toEqual(confirmedWith(secret, recoveryCodes));
    });

    it('does not use up the recovery code when disabling fails', async () => {
      const { secret } = await mfa.setup();
      const recoveryCodes = await mfa.confirm(codeFor(secret));
      jest
        .spyOn(mfa.userTotps, 'deleteByUserId')
        .mockRejectedValueOnce(failure);

      await expect(mfa.disable(recoveryCodes[0])).rejects.toThrow(
        UnexpectedMfaError,
      );
      expect(await storedMfa()).toEqual(confirmedWith(secret, recoveryCodes));
    });

    it('counts wrong codes for disabling and locks MFA', async () => {
      const { secret } = await mfa.setup();
      await mfa.confirm(codeFor(secret));

      for (let attempt = 1; attempt < MAX_FAILED_ATTEMPTS; attempt++) {
        await expect(mfa.disable('999999')).rejects.toThrow(
          InvalidMfaCodeError,
        );
      }
      await expect(mfa.disable('999999')).rejects.toThrow(MfaLockedError);
      await expect(mfa.disable(codeFor(secret))).rejects.toThrow(
        MfaLockedError,
      );
    });
  });

  /**
   * Resolves once the request is done or a query of this spec waits for a
   * lock, which means the request cannot get further until the paused one is
   * released.
   */
  async function settledOrWaitingForLock(
    request: Promise<unknown>,
  ): Promise<void> {
    let settled = false;
    const markSettled = () => {
      settled = true;
    };
    request.then(markSettled, markSettled);
    while (!settled) {
      const [{ waiting }] = await dataSource.query<[{ waiting: boolean }]>(
        `SELECT EXISTS (
           SELECT 1 FROM pg_stat_activity
           WHERE application_name = $1 AND wait_event_type = 'Lock'
         ) AS waiting`,
        [schemaName],
      );
      if (waiting) return;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }

  async function storedMfa() {
    const totp = await dataSource
      .getRepository(UserTotpRecord)
      .findOneBy({ userId });
    const codes = await dataSource
      .getRepository(MfaRecoveryCodeRecord)
      .findBy({ userId });
    if (!totp && codes.length === 0) return null;
    return {
      secret: totp?.encryptedSecret.replace('encrypted:', '') ?? null,
      confirmed: totp !== null && totp.confirmedAt !== null,
      recoveryCodes: codes
        .filter(({ usedAt }) => usedAt === null)
        .map(({ codeHash }) => codeHash.replace('hash:', ''))
        .sort((left, right) => left.localeCompare(right)),
    };
  }
});

function confirmedWith(secret: string, recoveryCodes: string[]) {
  expect(recoveryCodes).toHaveLength(RECOVERY_CODE_COUNT);
  return {
    secret,
    confirmed: true,
    recoveryCodes: [...recoveryCodes].sort((left, right) =>
      left.localeCompare(right),
    ),
  };
}

function codeFor(secret: string): string {
  return secret.replace('secret-', '').padStart(6, '0');
}

/** Holds the next call of a method back until it is released. */
function pauseBefore<Target extends object>(
  target: Target,
  method: jest.FunctionPropertyNames<Target>,
): { reached: Promise<void>; release: () => void } {
  let markReached: () => void = () => undefined;
  let release: () => void = () => undefined;
  const reached = new Promise<void>((resolve) => (markReached = resolve));
  const released = new Promise<void>((resolve) => (release = resolve));
  const original = (
    target[method] as (...args: unknown[]) => Promise<unknown>
  ).bind(target);
  (jest.spyOn(target, method) as jest.SpyInstance).mockImplementationOnce(
    async (...args: unknown[]) => {
      markReached();
      await released;
      return original(...args);
    },
  );
  return { reached, release };
}

function createMfa(
  userId: UUID,
  txHost: TransactionHost<TransactionalAdapterTypeOrm>,
) {
  const user = aUser({ id: userId });
  const userTotps = new LocalUserTotpsRepository(txHost);
  const recoveryCodes = new LocalMfaRecoveryCodesRepository(txHost);
  const encryption: TotpSecretEncryptionPort = {
    encrypt: async (secret) => `encrypted:${secret}`,
    decrypt: async (ciphertext) => ciphertext.replace('encrypted:', ''),
  };
  let secrets = 0;
  let timeStep = 0;
  const totp: TotpPort = {
    generateSecret: () => `secret-${++secrets}`,
    buildOtpauthUri: ({ secret }) => `otpauth://${secret}`,
    generateQrDataUri: async (uri) => `data:${uri}`,
    // Each valid code gets a new time step, so replay protection stays quiet.
    verifyCode: async (secret, code) =>
      code === codeFor(secret) ? ++timeStep : null,
  };
  const hashText = {
    execute: async ({ plainText }: HashTextCommand) => `hash:${plainText}`,
  } as unknown as HashTextUseCase;
  const compareHash = {
    execute: async ({ plainText, hash }: CompareHashCommand) =>
      hash === `hash:${plainText}`,
  } as unknown as CompareHashUseCase;

  const setupTotp = new SetupTotpUseCase(userTotps, encryption, totp);
  const confirmTotp = new ConfirmTotpUseCase(
    userTotps,
    recoveryCodes,
    encryption,
    totp,
    hashText,
  );
  const verifyMfaCode = new VerifyMfaCodeUseCase(
    userTotps,
    recoveryCodes,
    encryption,
    totp,
    compareHash,
  );
  const disableMfa = new DisableMfaUseCase(
    userTotps,
    recoveryCodes,
    {
      findByOrgId: async () => null,
    } as unknown as OrgMfaRequirementsRepository,
    verifyMfaCode,
  );
  const resetUserMfa = new ResetUserMfaUseCase(
    {
      get: (key: string) => (key === 'orgId' ? user.orgId : randomUUID()),
    } as unknown as ContextService,
    { execute: async () => user } as unknown as FindUserByIdUseCase,
    userTotps,
    recoveryCodes,
  );

  return {
    userTotps,
    recoveryCodes,
    encryption,
    setup: () => setupTotp.execute(new SetupTotpCommand(userId, user.email)),
    confirm: (code: string) =>
      confirmTotp.execute(new ConfirmTotpCommand(userId, code)),
    verify: (code: string) =>
      verifyMfaCode.execute(new VerifyMfaCodeCommand(userId, code)),
    disable: (code: string) =>
      disableMfa.execute(new DisableMfaCommand(userId, user.orgId, code)),
    reset: () => resetUserMfa.execute(new ResetUserMfaCommand(userId)),
  };
}
