import { randomUUID, type UUID } from 'crypto';
import {
  CreditRateNotFoundError,
  CreditRateOrgNotFoundError,
} from 'src/iam/credit-rates/application/credit-rates.errors';
import { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';
import { OrgRecord } from 'src/iam/orgs/infrastructure/repositories/local/schema/org.record';
import { LocalCreditRateRepository } from './local-credit-rate.repository';
import { LocalOrgCreditRateRepository } from './local-org-credit-rate.repository';
import { CreditRateMapper } from './mappers/credit-rate.mapper';
import {
  createCreditRateTestDb,
  type CreditRateTestDb,
} from './testing/credit-rate-db.fixtures';

describe('LocalOrgCreditRateRepository', () => {
  let db: CreditRateTestDb;
  let repository: LocalOrgCreditRateRepository;
  let creditRates: LocalCreditRateRepository;

  beforeAll(async () => {
    db = await createCreditRateTestDb();
    repository = new LocalOrgCreditRateRepository(
      new CreditRateMapper(),
      db.txHost,
    );
    creditRates = new LocalCreditRateRepository(
      new CreditRateMapper(),
      db.txHost,
    );
  }, 30_000);

  afterEach(async () => {
    await db.clear();
  });

  afterAll(async () => {
    await db?.destroy();
  }, 30_000);

  const createOrg = async (): Promise<UUID> => {
    const id = randomUUID();
    await db.dataSource
      .getRepository(OrgRecord)
      .insert({ id, name: 'Gemeinde' });
    return id;
  };

  const createCreditRate = (name: string, creditsPerEuro: number) =>
    creditRates.create(new CreditRate({ name, creditsPerEuro }));

  it('reports an org without a credit rate as "None" and an unknown org as missing', async () => {
    const orgId = await createOrg();

    expect(await repository.findByOrgId(orgId)).toEqual({
      orgId,
      creditRate: null,
    });
    expect(await repository.findCreditsPerEuroByOrgId(orgId)).toBeNull();
    expect(await repository.findByOrgId(randomUUID())).toBeNull();
  });

  it('replaces the credit rate of an org on reassignment, so the org has one at most', async () => {
    const orgId = await createOrg();
    const standard = await createCreditRate('Standard', 1000);
    const discount = await createCreditRate('Discount', 800.5);

    await repository.assign(orgId, standard.id);
    await repository.assign(orgId, discount.id);

    expect(await repository.findByOrgId(orgId)).toEqual({
      orgId,
      creditRate: expect.objectContaining({
        id: discount.id,
        creditsPerEuro: 800.5,
      }) as CreditRate,
    });
    expect(await repository.findCreditsPerEuroByOrgId(orgId)).toBe(800.5);
    expect(await repository.countOrgsByCreditRateId(standard.id)).toBe(0);
    expect(await repository.countOrgsByCreditRateId(discount.id)).toBe(1);
  });

  it('reads the current value of the credit rate after it changes', async () => {
    const orgId = await createOrg();
    const standard = await createCreditRate('Standard', 1000);
    await repository.assign(orgId, standard.id);

    await creditRates.update(standard.id, { creditsPerEuro: 1100 });

    expect(await repository.findCreditsPerEuroByOrgId(orgId)).toBe(1100);
  });

  it('refuses an unknown org or credit rate and assigns nothing', async () => {
    const orgId = await createOrg();
    const standard = await createCreditRate('Standard', 1000);
    const missingId = randomUUID();

    await expect(repository.assign(missingId, standard.id)).rejects.toThrow(
      CreditRateOrgNotFoundError,
    );
    await expect(repository.assign(orgId, missingId)).rejects.toThrow(
      CreditRateNotFoundError,
    );
    expect(await repository.countOrgsByCreditRateId(standard.id)).toBe(0);
    expect(await repository.findByOrgId(orgId)).toEqual({
      orgId,
      creditRate: null,
    });
  });

  it('sets an org back to "None", also when it had none, and reports an unknown org', async () => {
    const orgId = await createOrg();
    const standard = await createCreditRate('Standard', 1000);
    await repository.assign(orgId, standard.id);

    expect(await repository.unassign(orgId)).toBe(true);
    expect(await repository.findCreditsPerEuroByOrgId(orgId)).toBeNull();
    expect(await repository.unassign(orgId)).toBe(true);
    expect(await repository.unassign(randomUUID())).toBe(false);
  });

  it('removes the assignment with the org and keeps the credit rate', async () => {
    const orgId = await createOrg();
    const standard = await createCreditRate('Standard', 1000);
    await repository.assign(orgId, standard.id);

    await db.dataSource.getRepository(OrgRecord).delete({ id: orgId });

    expect(await repository.countOrgsByCreditRateId(standard.id)).toBe(0);
    expect(
      (await creditRates.findAll()).map(({ creditRate }) => creditRate.id),
    ).toEqual([standard.id]);
  });
});
